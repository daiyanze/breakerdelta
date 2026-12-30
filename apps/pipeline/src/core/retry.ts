import { type Db, runSteps, runs } from "@bd/db";
import { and, desc, eq } from "drizzle-orm";
import {
  continueRetry,
  RETRY_PENDING,
  type RetryOutcome,
  type RunnerOptions,
  type Step,
} from "./runner.ts";
import { rescanMissing, type ScanDeps, type ScanOutput, scanOutputFromRows } from "./scan.ts";

export type RetryResult =
  | (Exclude<RetryOutcome, { status: "refused" }> & {
      slot: string;
      tried: string[];
      recovered: string[];
    })
  | { status: "refused" };

export async function pendingRetry(db: Db): Promise<string | null> {
  const latest = await db
    .select({ slot: runs.slot, pending: RETRY_PENDING })
    .from(runs)
    .orderBy(desc(runs.startedAt), desc(runs.slot))
    .limit(1)
    .get();
  return latest && Number(latest.pending) === 1 ? latest.slot : null;
}

export async function runRetry(
  db: Db,
  now: () => number,
  slot: string,
  scan: ScanDeps,
  steps: readonly Step[],
  options: RunnerOptions,
): Promise<RetryResult> {
  let tried: string[] = [];
  let recovered: string[] = [];
  const outcome = await continueRetry(db, now, slot, steps, options, async (since, outputs) => {
    if (outputs.has("scan")) return;
    const where = and(
      eq(runSteps.slot, slot),
      eq(runSteps.step, "scan"),
      eq(runSteps.status, "done"),
    );
    const row = await db.select({ output: runSteps.output }).from(runSteps).where(where).get();
    if (!row?.output) return;
    const before = JSON.parse(row.output) as ScanOutput;
    try {
      const rescan = await rescanMissing(scan, db, slot, now(), before);
      const output = JSON.stringify(rescan.output);
      await db
        .update(runSteps)
        .set({ output, finishedAt: Math.max(now(), since) })
        .where(where);
      tried = rescan.tried;
      recovered = rescan.recovered;
      outputs.set("scan", rescan.output);
    } catch (err) {
      console.warn(`retry ${slot}: scan not completed (${(err as Error)?.name ?? "error"})`);
      outputs.set("scan", await scanOutputFromRows(db, slot, before));
    }
  });
  if (outcome.status === "refused") return outcome;
  return { ...outcome, slot, tried, recovered };
}
