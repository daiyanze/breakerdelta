import { slotId } from "@bd/core";
import { type Db, echoes } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { sql } from "drizzle-orm";
import { deletable, neverWave, PURGE_CHUNK, purgeTopicStatements } from "./purge.ts";
import type { Step } from "./runner.ts";
import { slotStart } from "./scan.ts";
import { readSettings } from "./settings.ts";

export interface RetentionDeps {
  blobs: Blobs;
}

export interface RetentionOutput {
  echoesRemoved: number;
  topicsRemoved: number;
  runLogsRemoved: { runs: number; runSteps: number; scanResults: number; modelCalls: number };
  rawRemoved: number;
}

const DAY = 86_400_000;

const CHUNK = PURGE_CHUNK;

const SLOT_ID = /^\d{8}T\d{4}$/;

export function retentionStep(deps: RetentionDeps): Step {
  return {
    name: "retention",
    async run(ctx): Promise<RetentionOutput> {
      const nowMs = ctx.now();
      const { settings } = await readSettings(ctx.db, nowMs);

      const echoCutoff = nowMs - settings.echoRetentionDays * DAY;
      const expired = await ctx.db
        .select({ id: echoes.id })
        .from(echoes)
        .where(sql`${echoes.firstSeenAt} < ${echoCutoff}
          AND NOT EXISTS (SELECT 1 FROM echo_metrics m
            WHERE m.echo_id = ${echoes.id} AND m.seen_at >= ${echoCutoff})
          AND NOT EXISTS (SELECT 1 FROM summary_evidence s WHERE s.echo_id = ${echoes.id})
          AND NOT EXISTS (SELECT 1 FROM topic_edits t WHERE t.echo_id = ${echoes.id})
          AND (${echoes.topicId} IS NULL OR ${neverWave(sql`${echoes.topicId}`)})`);

      const ids = expired.map((e) => e.id);
      const writes = [];
      for (let i = 0; i < ids.length; i += CHUNK) {
        const part = JSON.stringify(ids.slice(i, i + CHUNK));
        writes.push(
          ctx.db.run(sql`DELETE FROM echo_metrics
            WHERE echo_id IN (SELECT value FROM json_each(${part}))`),
          ctx.db.run(sql`DELETE FROM echoes WHERE id IN (SELECT value FROM json_each(${part}))`),
        );
      }
      const [first, ...rest] = writes;
      if (first) await ctx.db.batch([first, ...rest]);

      const emptied = await ctx.db.values<[string]>(sql`SELECT t.id FROM topics t
        WHERE t.created_at < ${echoCutoff} AND t.merged_into IS NULL
          AND NOT EXISTS (SELECT 1 FROM echoes e WHERE e.topic_id = t.id)
          AND ${neverWave(sql.raw("t.id"))} AND ${deletable(sql.raw("t.id"))}`);
      const [firstPurge, ...restPurge] = purgeTopicStatements(
        ctx.db,
        emptied.map(([id]) => id),
      );
      if (firstPurge) await ctx.db.batch([firstPurge, ...restPurge]);

      const trendDays = Math.ceil(settings.trendHours / 24);
      const logDays = Math.max(
        settings.runLogRetentionDays,
        settings.reportWindowDays,
        settings.editionDays + trendDays,
      );
      const runLogsRemoved = await trimRunLogs(
        ctx.db,
        slotId(nowMs - logDays * DAY, 1),
        settings.recentScans,
      );

      const rawCutoff = nowMs - settings.rawRetentionDays * DAY;
      let rawRemoved = 0;
      for (const key of await deps.blobs.list("raw/")) {
        const slot = key.split("/")[1] ?? "";
        if (!SLOT_ID.test(slot) || slotStart(slot) >= rawCutoff) continue;
        await deps.blobs.delete(key);
        rawRemoved++;
      }

      return {
        echoesRemoved: ids.length,
        topicsRemoved: emptied.length,
        runLogsRemoved,
        rawRemoved,
      };
    },
  };
}

function runLogRows(cutoff: string, recentScans: number) {
  return {
    runs: sql`SELECT rowid AS id FROM runs WHERE slot < ${cutoff} AND status <> 'running'
      AND slot < (SELECT MAX(slot) FROM runs WHERE status = 'done')`,
    runSteps: sql`SELECT rowid AS id FROM run_steps s WHERE s.slot < ${cutoff}
      AND s.slot NOT IN (SELECT slot FROM runs WHERE status = 'running')
      AND s.slot < (SELECT MAX(r.slot) FROM run_steps r WHERE r.step = s.step AND r.status = 'done')`,
    scanResults: sql`SELECT id FROM (
        SELECT id, slot,
          ROW_NUMBER() OVER (PARTITION BY group_id ORDER BY slot DESC, id DESC) AS latest,
          ROW_NUMBER() OVER (PARTITION BY group_id ORDER BY slot, id) AS earliest,
          MAX(CASE WHEN ok = 1 THEN slot END) OVER (PARTITION BY group_id) AS good,
          MAX(CASE WHEN ok = 0 THEN slot END) OVER (PARTITION BY group_id) AS missed
        FROM scan_results
        WHERE slot <= (SELECT MAX(slot) FROM runs WHERE status = 'done')
          AND EXISTS (SELECT 1 FROM scan_results o WHERE o.slot < ${cutoff}))
      WHERE slot < ${cutoff} AND latest > ${recentScans} AND earliest > 1 AND good IS NOT NULL
        AND slot < COALESCE(MIN(good, missed), good)`,
    modelCalls: sql`SELECT rowid AS id FROM model_calls WHERE slot < ${cutoff}`,
  } as const;
}

const TABLES = {
  runs: "runs",
  runSteps: "run_steps",
  scanResults: "scan_results",
  modelCalls: "model_calls",
} as const;

async function trimRunLogs(
  db: Db,
  cutoff: string,
  recentScans: number,
): Promise<RetentionOutput["runLogsRemoved"]> {
  const rows = runLogRows(cutoff, recentScans);
  const picked = {} as Record<keyof typeof TABLES, number[]>;
  for (const key of Object.keys(TABLES) as (keyof typeof TABLES)[]) {
    picked[key] = (await db.values<[number]>(rows[key])).map(([id]) => Number(id));
  }
  const writes = [];
  for (const key of Object.keys(TABLES) as (keyof typeof TABLES)[]) {
    const ids = picked[key];
    for (let i = 0; i < ids.length; i += CHUNK) {
      const part = JSON.stringify(ids.slice(i, i + CHUNK));
      writes.push(
        db.run(sql`DELETE FROM ${sql.raw(TABLES[key])}
          WHERE rowid IN (SELECT value FROM json_each(${part}))`),
      );
    }
  }
  const [first, ...rest] = writes;
  if (first) await db.batch([first, ...rest]);
  return {
    runs: picked.runs.length,
    runSteps: picked.runSteps.length,
    scanResults: picked.scanResults.length,
    modelCalls: picked.modelCalls.length,
  };
}
