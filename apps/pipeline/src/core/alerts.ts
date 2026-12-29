import type { Settings } from "@bd/contracts";
import { type Db, runs } from "@bd/db";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";

export type Alert =
  | { kind: "no-run"; lastSlot: string; lastStartedAt: number; since: number }
  | { kind: "run-failed"; slot: string; step: string | null; since: number };

export async function alerts(
  db: Db,
  nowMs: number,
  settings: Pick<Settings, "runIntervalMinutes" | "alertMissedRuns">,
): Promise<Alert[]> {
  const out: Alert[] = [];

  const last = await db
    .select({ slot: runs.slot, startedAt: runs.startedAt })
    .from(runs)
    .orderBy(desc(runs.startedAt))
    .limit(1)
    .get();
  const allowedGap = settings.alertMissedRuns * settings.runIntervalMinutes * 60_000;
  if (last && nowMs - last.startedAt > allowedGap) {
    out.push({
      kind: "no-run",
      lastSlot: last.slot,
      lastStartedAt: last.startedAt,
      since: last.startedAt + allowedGap,
    });
  }

  const lastDone = await db
    .select({ finishedAt: runs.finishedAt })
    .from(runs)
    .where(eq(runs.status, "done"))
    .orderBy(desc(runs.finishedAt))
    .limit(1)
    .get();
  const failed = await db
    .select({
      slot: runs.slot,
      finishedAt: runs.finishedAt,
      startedAt: runs.startedAt,
      step: sql<string | null>`(SELECT s.step FROM run_steps s
        WHERE s.slot = runs.slot AND s.status = 'failed' LIMIT 1)`,
    })
    .from(runs)
    .where(
      lastDone?.finishedAt != null
        ? and(eq(runs.status, "failed"), gt(runs.finishedAt, lastDone.finishedAt))
        : eq(runs.status, "failed"),
    )
    .orderBy(asc(runs.startedAt));
  for (const f of failed) {
    out.push({
      kind: "run-failed",
      slot: f.slot,
      step: f.step,
      since: f.finishedAt ?? f.startedAt,
    });
  }

  return out;
}
