import { type Db, runSteps, runs } from "@bd/db";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";

export interface StepContext {
  slot: string;
  db: Db;
  now(): number;
  outputs: ReadonlyMap<string, unknown>;
}

export interface Step {
  name: string;
  run(ctx: StepContext): Promise<unknown>;
}

export interface RunnerOptions {
  maxAttempts: number;
  leaseMs: number;
  rowsWritten?: () => number;
}

export type RunOutcome =
  | { status: "done"; resumed: boolean }
  | { status: "failed"; resumed: boolean; step: string; error: string }
  | { status: "busy" }
  | { status: "finished"; runStatus: "done" | "failed" };

const MAX_ERROR = 200;

function describe(err: unknown): string {
  const text = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  return text.length > MAX_ERROR ? `${text.slice(0, MAX_ERROR - 1)}…` : text;
}

async function claim(db: Db, slot: string, nowMs: number, leaseMs: number): Promise<boolean> {
  const claimed = await db
    .update(runs)
    .set({ leaseUntil: nowMs + leaseMs })
    .where(
      and(
        eq(runs.slot, slot),
        eq(runs.status, "running"),
        or(isNull(runs.leaseUntil), lt(runs.leaseUntil, nowMs)),
      ),
    )
    .returning({ slot: runs.slot });
  return claimed.length === 1;
}

async function finish(
  db: Db,
  slot: string,
  status: "done" | "failed",
  nowMs: number,
  rowsWritten: number | null,
) {
  await db
    .update(runs)
    .set({ status, finishedAt: nowMs, leaseUntil: null, rowsWritten })
    .where(eq(runs.slot, slot));
}

async function number(db: Db, slot: string) {
  await db.run(sql`INSERT INTO issues (slot, number)
    SELECT ${slot}, (SELECT COALESCE(MAX(number), 0) + 1 FROM issues)
    WHERE NOT EXISTS (SELECT 1 FROM issues WHERE slot = ${slot})`);
}

export async function runSlot(
  db: Db,
  now: () => number,
  slot: string,
  steps: readonly Step[],
  options: RunnerOptions,
): Promise<RunOutcome> {
  const written = counter(options);
  const started = now();
  const opened = await db
    .insert(runs)
    .values({ slot, status: "running", startedAt: started })
    .onConflictDoNothing({ target: runs.slot })
    .returning({ slot: runs.slot });
  const resumed = opened.length === 0;

  if (resumed) {
    const row = await db
      .select({ status: runs.status })
      .from(runs)
      .where(eq(runs.slot, slot))
      .get();
    if (row && row.status !== "running") return { status: "finished", runStatus: row.status };
  }
  if (!(await claim(db, slot, now(), options.leaseMs))) return { status: "busy" };

  const done = await db
    .select({ step: runSteps.step, output: runSteps.output })
    .from(runSteps)
    .where(and(eq(runSteps.slot, slot), eq(runSteps.status, "done")));
  const outputs = new Map<string, unknown>(
    done.map((d) => [d.step, d.output === null ? null : JSON.parse(d.output)]),
  );

  const failed = await execute(db, now, slot, steps, options, outputs);
  if (failed) {
    await finish(db, slot, "failed", now(), written());
    return { status: "failed", resumed, ...failed };
  }
  await finish(db, slot, "done", now(), written());
  await number(db, slot);
  return { status: "done", resumed };
}

function counter(options: RunnerOptions): () => number | null {
  const before = options.rowsWritten?.();
  return () => {
    const after = options.rowsWritten?.();
    return before === undefined || after === undefined ? null : after - before;
  };
}

async function execute(
  db: Db,
  now: () => number,
  slot: string,
  steps: readonly Step[],
  options: RunnerOptions,
  outputs: Map<string, unknown>,
): Promise<{ step: string; error: string } | null> {
  for (const step of steps) {
    if (outputs.has(step.name)) continue;
    let lastError = "";
    let output: unknown = null;
    let json: string | null = null;
    let attempts = 0;
    const writtenBefore = options.rowsWritten?.();
    while (json === null && attempts < options.maxAttempts) {
      attempts++;
      try {
        output = (await step.run({ slot, db, now, outputs })) ?? null;
        json = JSON.stringify(output);
      } catch (err) {
        lastError = describe(err);
      }
    }
    const ok = json !== null;
    const writtenAfter = options.rowsWritten?.();
    const record = {
      slot,
      step: step.name,
      status: ok ? ("done" as const) : ("failed" as const),
      attempts,
      output: json,
      error: ok ? null : lastError,
      rowsWritten:
        writtenBefore === undefined || writtenAfter === undefined
          ? null
          : writtenAfter - writtenBefore,
      finishedAt: now(),
    };
    await db
      .insert(runSteps)
      .values(record)
      .onConflictDoUpdate({ target: [runSteps.slot, runSteps.step], set: record });
    if (!ok) return { step: step.name, error: lastError };
    outputs.set(step.name, output);
    await db
      .update(runs)
      .set({ leaseUntil: now() + options.leaseMs })
      .where(eq(runs.slot, slot));
  }
  return null;
}

export const RETRY_PENDING = sql`(${runs.retriedAt} IS NOT NULL AND (${runs.finishedAt} IS NULL OR ${runs.finishedAt} < ${runs.retriedAt}))`;

export const RETRY_KEEPS: readonly string[] = ["sources"];

export type RetryOutcome =
  | { status: "done"; since: number }
  | { status: "failed"; since: number; step: string; error: string }
  | { status: "refused" };

export async function continueRetry(
  db: Db,
  now: () => number,
  slot: string,
  steps: readonly Step[],
  options: RunnerOptions,
  prepare: (since: number, outputs: Map<string, unknown>) => Promise<void> = async () => {},
): Promise<RetryOutcome> {
  const written = counter(options);
  const t = now();
  const claimed = await db
    .update(runs)
    .set({ leaseUntil: t + options.leaseMs })
    .where(
      and(eq(runs.slot, slot), RETRY_PENDING, or(isNull(runs.leaseUntil), lt(runs.leaseUntil, t))),
    )
    .returning({ status: runs.status, since: runs.retriedAt });
  const run = claimed[0];
  if (!run || run.since === null) return { status: "refused" };
  const since = run.since;

  const done = await db
    .select({ step: runSteps.step, output: runSteps.output, finishedAt: runSteps.finishedAt })
    .from(runSteps)
    .where(and(eq(runSteps.slot, slot), eq(runSteps.status, "done")));
  const outputs = new Map<string, unknown>(
    done
      .filter((d) => RETRY_KEEPS.includes(d.step) || d.finishedAt >= since)
      .map((d) => [d.step, d.output === null ? null : JSON.parse(d.output)]),
  );
  await prepare(since, outputs);
  const failed = await execute(db, now, slot, steps, options, outputs);
  const status = failed && run.status !== "done" ? "failed" : "done";
  await finish(db, slot, status, now(), written());
  if (status === "done") await number(db, slot);
  return failed ? { status: "failed", since, ...failed } : { status: "done", since };
}
