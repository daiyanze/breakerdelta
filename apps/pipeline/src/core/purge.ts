import type { Db } from "@bd/db";
import { type SQL, sql } from "drizzle-orm";

export const PURGE_CHUNK = 500;

export function deletable(id: SQL): SQL {
  return sql`(${id} NOT IN (SELECT topic_id FROM summaries)
    AND ${id} NOT IN (SELECT topic_id FROM events
      WHERE type NOT IN ('wave_rising', 'went_flat'))
    AND ${id} NOT IN (SELECT topic_id FROM predictions)
    AND ${id} NOT IN (SELECT topic_id FROM topic_edits
      UNION SELECT other_topic_id FROM topic_edits WHERE other_topic_id IS NOT NULL)
    AND ${id} NOT IN (SELECT merged_into FROM topics WHERE merged_into IS NOT NULL)
    AND ${id} NOT IN (SELECT c.topic_id FROM summary_evidence se JOIN echoes c ON c.id = se.echo_id
      WHERE c.topic_id IS NOT NULL))`;
}

export function neverWave(id: SQL): SQL {
  return sql`(${id} NOT IN (
    SELECT id FROM topics WHERE state IN ('up', 'flat') OR formed_at IS NOT NULL
    UNION SELECT topic_id FROM wave_points WHERE state IN ('up', 'flat')
    UNION SELECT topic_id FROM events WHERE type = 'wave_formed'))`;
}

export function purgeTopicStatements(db: Db, ids: readonly string[], guard: SQL = sql`1 = 1`) {
  const out = [];
  for (let i = 0; i < ids.length; i += PURGE_CHUNK) {
    const part = JSON.stringify(ids.slice(i, i + PURGE_CHUNK));
    const gone = sql`(SELECT value FROM json_each(${part})
      WHERE value NOT IN (SELECT id FROM topics))`;
    out.push(
      db.run(sql`DELETE FROM topics WHERE id IN (SELECT value FROM json_each(${part}) j
        WHERE ${deletable(sql.raw("j.value"))} AND ${guard})`),
      db.run(sql`DELETE FROM echo_metrics
        WHERE echo_id IN (SELECT id FROM echoes WHERE topic_id IN ${gone})`),
      db.run(sql`DELETE FROM wave_points WHERE topic_id IN ${gone}`),
      db.run(sql`DELETE FROM topic_aliases WHERE topic_id IN ${gone}`),
      db.run(sql`DELETE FROM echo_checks WHERE topic_id IN ${gone}`),
      db.run(sql`DELETE FROM topic_holds WHERE topic_id IN ${gone}`),
      db.run(sql`DELETE FROM events WHERE topic_id IN ${gone}
        AND type IN ('wave_rising', 'went_flat')`),
      db.run(sql`DELETE FROM model_jobs WHERE topic_id IN ${gone}`),
      db.run(sql`DELETE FROM echoes WHERE topic_id IN ${gone}`),
    );
  }
  return out;
}
