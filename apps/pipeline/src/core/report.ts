import type { Settings } from "@bd/contracts";
import { type Db, runSteps, runs, scanResults } from "@bd/db";
import { asc, sql } from "drizzle-orm";
import { type Alert, alerts, type QueueAlertInput } from "./alerts.ts";
import { type DailyUsage, usageByDay } from "./usage.ts";

const DAY_MS = 86_400_000;

export interface RunReport {
  window: {
    days: number;
    fromDay: string;
    toDay: string;
  };
  runs: {
    total: number;
    done: number;
    failed: number;
    running: number;
    averageDurationMs: number | null;
    maxDurationMs: number | null;
  };
  days: { day: string; runs: number; done: number; failed: number; rowsWritten: number | null }[];
  steps: {
    step: string;
    done: number;
    failed: number;
    attempts: number;
    rowsWritten: number | null;
  }[];
  models: DailyUsage[];
  sources: {
    group: string;
    scans: number;
    ok: number;
    missed: number;
    items: number;
    lastOkSlot: string | null;
  }[];
  alerts: Alert[];
}

function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10).replaceAll("-", "");
}

export async function runReport(
  db: Db,
  nowMs: number,
  settings: Pick<Settings, "reportWindowDays" | "runIntervalMinutes" | "alertMissedRuns"> &
    Partial<Pick<Settings, "summarizeProviders" | "queueFallbackMinutes">>,
  queue?: QueueAlertInput | null,
): Promise<RunReport> {
  const days = settings.reportWindowDays;
  const fromDay = utcDay(nowMs - (days - 1) * DAY_MS);
  const toDay = utcDay(nowMs);

  const runDay = sql<string>`substr(${runs.slot}, 1, 8)`;
  const inWindow = sql`${runDay} >= ${fromDay} AND ${runDay} <= ${toDay}`;
  const duration = sql`CASE WHEN ${runs.finishedAt} IS NOT NULL THEN ${runs.finishedAt} - ${runs.startedAt} END`;
  const totals = await db
    .select({
      total: sql<number>`count(*)`,
      done: sql<number>`coalesce(sum(${runs.status} = 'done'), 0)`,
      failed: sql<number>`coalesce(sum(${runs.status} = 'failed'), 0)`,
      running: sql<number>`coalesce(sum(${runs.status} = 'running'), 0)`,
      averageDurationMs: sql<number | null>`avg(${duration})`,
      maxDurationMs: sql<number | null>`max(${duration})`,
    })
    .from(runs)
    .where(inWindow)
    .get();

  const perDay = await db
    .select({
      day: runDay,
      runs: sql<number>`count(*)`,
      done: sql<number>`sum(${runs.status} = 'done')`,
      failed: sql<number>`sum(${runs.status} = 'failed')`,
      rowsWritten: sql<number | null>`sum(${runs.rowsWritten})`,
    })
    .from(runs)
    .where(inWindow)
    .groupBy(runDay)
    .orderBy(asc(runDay));

  const stepDay = sql<string>`substr(${runSteps.slot}, 1, 8)`;
  const steps = await db
    .select({
      step: runSteps.step,
      done: sql<number>`sum(${runSteps.status} = 'done')`,
      failed: sql<number>`sum(${runSteps.status} = 'failed')`,
      attempts: sql<number>`sum(${runSteps.attempts})`,
      rowsWritten: sql<number | null>`sum(${runSteps.rowsWritten})`,
    })
    .from(runSteps)
    .where(sql`${stepDay} >= ${fromDay} AND ${stepDay} <= ${toDay}`)
    .groupBy(runSteps.step)
    .orderBy(asc(runSteps.step));

  const scanDay = sql<string>`substr(${scanResults.slot}, 1, 8)`;
  const lastOk = sql<string | null>`(SELECT max(s.slot) FROM scan_results s
    WHERE s.group_id = scan_results.group_id AND s.ok = 1)`;
  const sources = await db
    .select({
      group: scanResults.groupId,
      scans: sql<number>`count(*)`,
      ok: sql<number>`sum(${scanResults.ok} = 1)`,
      missed: sql<number>`sum(${scanResults.ok} = 0)`,
      items: sql<number>`sum(${scanResults.itemCount})`,
      lastOkSlot: lastOk,
    })
    .from(scanResults)
    .where(sql`${scanDay} >= ${fromDay} AND ${scanDay} <= ${toDay}`)
    .groupBy(scanResults.groupId)
    .orderBy(asc(scanResults.groupId));

  const orNull = (v: number | null | undefined) =>
    v === null || v === undefined ? null : Math.round(Number(v));
  return {
    window: { days, fromDay, toDay },
    runs: {
      total: Number(totals?.total ?? 0),
      done: Number(totals?.done ?? 0),
      failed: Number(totals?.failed ?? 0),
      running: Number(totals?.running ?? 0),
      averageDurationMs: orNull(totals?.averageDurationMs),
      maxDurationMs: orNull(totals?.maxDurationMs),
    },
    days: perDay.map((d) => ({
      day: d.day,
      runs: Number(d.runs),
      done: Number(d.done),
      failed: Number(d.failed),
      rowsWritten: orNull(d.rowsWritten),
    })),
    steps: steps.map((s) => ({
      step: s.step,
      done: Number(s.done),
      failed: Number(s.failed),
      attempts: Number(s.attempts),
      rowsWritten: orNull(s.rowsWritten),
    })),
    models: await usageByDay(db, { fromDay, toDay }),
    sources: sources.map((g) => ({
      group: g.group,
      scans: Number(g.scans),
      ok: Number(g.ok),
      missed: Number(g.missed),
      items: Number(g.items),
      lastOkSlot: g.lastOkSlot ?? null,
    })),
    alerts: await alerts(db, nowMs, settings, queue),
  };
}
