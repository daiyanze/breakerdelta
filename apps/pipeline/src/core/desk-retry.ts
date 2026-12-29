import type { Db } from "@bd/db";
import type { Database, DeskEditor, DeskRetryResult } from "@bd/ports";
import { sql } from "drizzle-orm";
import { peekSettings } from "./settings.ts";

export interface RetryPorts {
  start: () => void;
}

export const NO_RETRY: RetryPorts = { start: () => {} };

const HOUR = 60 * 60 * 1000;

const LATEST = `SELECT slot, status, lease_until AS leaseUntil,
  (retried_at IS NOT NULL AND (finished_at IS NULL OR finished_at < retried_at)) AS pending
FROM runs ORDER BY started_at DESC, slot DESC LIMIT 1`;

const MISSED = `SELECT COUNT(*) AS n FROM scan_results r
LEFT JOIN source_groups g ON g.id = r.group_id
WHERE r.slot = ? AND r.ok = 0 AND COALESCE(g.enabled, 1) = 1`;

export async function retryDeskSlot(
  database: Database,
  db: Db,
  now: number,
  editor: DeskEditor,
  slot: string,
  ports: RetryPorts,
): Promise<DeskRetryResult> {
  const latest = await database.first<{
    slot: string;
    status: string;
    leaseUntil: number | null;
    pending: number;
  }>(LATEST);
  if (latest === null || typeof slot !== "string" || latest.slot !== slot) {
    return { kind: "unknown" };
  }
  const held = latest.leaseUntil !== null && Number(latest.leaseUntil) >= now;
  if (held || Number(latest.pending) === 1) return { kind: "running" };
  const missed = await database.first<{ n: number }>(MISSED, slot);
  const groups = Number(missed?.n ?? 0);
  const failedSteps = await database.first<{ n: number }>(
    "SELECT COUNT(*) AS n FROM run_steps WHERE slot = ? AND status = 'failed'",
    slot,
  );
  if (groups === 0 && Number(failedSteps?.n ?? 0) === 0 && latest.status === "done") {
    return { kind: "nothing" };
  }

  const limit = (await peekSettings(db)).deskSlotRetriesPerHour;
  const recent = await database.all<{ at: number }>(
    `SELECT at FROM desk_audit WHERE action = 'retry_slot' AND at > ?
     ORDER BY at DESC LIMIT ?`,
    now - HOUR,
    limit,
  );
  if (recent.length >= limit) {
    return { kind: "limited", until: Number(recent.at(-1)?.at ?? now) + HOUR };
  }

  const request = crypto.randomUUID();
  const detail = JSON.stringify({ slot, groups, request });
  await db.batch([
    db.run(sql`UPDATE runs SET retries = retries + 1, retried_at = ${now}, retried_by = ${editor.id}
      WHERE slot = ${slot} AND (lease_until IS NULL OR lease_until < ${now})
        AND (finished_at IS NULL OR finished_at < ${now})
        AND NOT (retried_at IS NOT NULL AND (finished_at IS NULL OR finished_at < retried_at))
        AND NOT EXISTS (SELECT 1 FROM runs newer WHERE newer.started_at > runs.started_at
          OR (newer.started_at = runs.started_at AND newer.slot > runs.slot))`),
    db.run(sql`INSERT INTO desk_audit (editor, method, action, detail, at)
      SELECT ${editor.id}, ${editor.method}, 'retry_slot', ${detail}, ${now}
      FROM runs WHERE slot = ${slot} AND retried_at = ${now} AND retried_by = ${editor.id}
        AND (finished_at IS NULL OR finished_at < retried_at)
        AND NOT EXISTS (SELECT 1 FROM desk_audit WHERE action = 'retry_slot' AND at = ${now}
          AND editor = ${editor.id} AND json_extract(detail, '$.slot') = ${slot})`),
  ]);
  const marked = await database.first<{ n: number }>(
    `SELECT COUNT(*) AS n FROM desk_audit
     WHERE action = 'retry_slot' AND at = ? AND json_extract(detail, '$.request') = ?`,
    now,
    request,
  );
  if (Number(marked?.n ?? 0) !== 1) {
    const latestNow = await database.first<{ slot: string }>(LATEST);
    return latestNow?.slot === slot ? { kind: "running" } : { kind: "unknown" };
  }
  ports.start();
  return { kind: "started", groups };
}
