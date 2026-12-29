import { QUEUE_URL, type Settings, SettingsSchema } from "@bd/contracts";
import { assignJobs, type Db, modelJobs, runs } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { LAST_POLL_KEY } from "./queue.ts";

const DAY_MS = 86_400_000;

export type Alert =
  | { kind: "no-run"; lastSlot: string; lastStartedAt: number; since: number }
  | { kind: "run-failed"; slot: string; step: string | null; since: number }
  | {
      kind: "queue-silent";
      lastPollAt: number | null;
      promptVersion: string | null;
      since: number;
    }
  | { kind: "queue-misses"; day: string; missed: number; ended: number; since: number };

export const QUEUE_MISS_MIN = SettingsSchema.parse({}).alertQueueMissMin;

type AlertSettings = Pick<Settings, "runIntervalMinutes" | "alertMissedRuns"> &
  Partial<
    Pick<
      Settings,
      "summarizeProviders" | "assignProviders" | "queueFallbackMinutes" | "alertQueueMissMin"
    >
  >;

export interface QueueAlertInput {
  blobs: Blobs;
  promptVersion: string | null;
  assignPromptVersion?: string | null;
}

export async function alerts(
  db: Db,
  nowMs: number,
  settings: AlertSettings,
  queue?: QueueAlertInput | null,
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

  const summarizeQueued = settings.summarizeProviders?.[0]?.baseUrl === QUEUE_URL;
  const assignQueued =
    settings.assignProviders?.[0]?.baseUrl === QUEUE_URL &&
    queue?.assignPromptVersion !== undefined;
  if (queue && (summarizeQueued || assignQueued)) {
    out.push(
      ...(await queueAlerts(
        db,
        nowMs,
        settings.queueFallbackMinutes ?? 30,
        settings.alertQueueMissMin ?? QUEUE_MISS_MIN,
        queue,
        { summarize: summarizeQueued, assign: assignQueued },
      )),
    );
  }

  return out;
}

async function queueAlerts(
  db: Db,
  nowMs: number,
  fallbackMinutes: number,
  missMin: number,
  queue: QueueAlertInput,
  tasks: { summarize: boolean; assign: boolean },
): Promise<Alert[]> {
  const out: Alert[] = [];
  let poll: { at?: unknown; promptVersion?: unknown; assignPromptVersion?: unknown } | null = null;
  try {
    const bytes = await queue.blobs.get(LAST_POLL_KEY);
    poll = bytes ? JSON.parse(new TextDecoder().decode(bytes)) : null;
  } catch {
    poll = null;
  }
  const fallbackMs = fallbackMinutes * 60_000;
  const silence = (asked: unknown, version: string | null) => {
    const valid =
      poll !== null && typeof poll.at === "number" && (asked ?? null) === version ? poll.at : null;
    if (valid === null || nowMs - valid > fallbackMs) {
      out.push({
        kind: "queue-silent",
        lastPollAt: valid,
        promptVersion: version,
        since: valid === null ? nowMs : valid + fallbackMs,
      });
    }
  };
  if (tasks.summarize) silence(poll?.promptVersion, queue.promptVersion);
  if (tasks.assign) silence(poll?.assignPromptVersion, queue.assignPromptVersion ?? null);
  const counts = async (table: typeof modelJobs | typeof assignJobs) =>
    db
      .select({
        ended: sql<number>`COUNT(*)`,
        missed: sql<number>`SUM(CASE WHEN ${table.status} IN ('failed', 'rejected', 'expired') THEN 1 ELSE 0 END)`,
      })
      .from(table)
      .where(
        and(
          gt(table.createdAt, nowMs - DAY_MS),
          sql`${table.status} IN ('used', 'failed', 'rejected', 'expired')`,
        ),
      )
      .get();
  const parts = [
    ...(tasks.summarize ? [await counts(modelJobs)] : []),
    ...(tasks.assign ? [await counts(assignJobs)] : []),
  ];
  const ended = {
    ended: parts.reduce((n, p) => n + Number(p?.ended ?? 0), 0),
    missed: parts.reduce((n, p) => n + Number(p?.missed ?? 0), 0),
  };
  const total = Number(ended?.ended ?? 0);
  const missed = Number(ended?.missed ?? 0);
  if (total >= missMin && missed * 2 > total) {
    const day = new Date(nowMs).toISOString().slice(0, 10).replaceAll("-", "");
    out.push({ kind: "queue-misses", day, missed, ended: total, since: nowMs });
  }
  return out;
}
