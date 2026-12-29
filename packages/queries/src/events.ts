/**
 * The topic as a radar event (ADR 0038, section 7): the facts radar's
 * `evaluate` computed by a run, read from `event_points`.
 */
import type { EventFacts } from "@bd/contracts";
import { sql } from "drizzle-orm";
import { among, type QueryContext } from "./context.ts";

type Row = [string, EventFacts["state"], number, number, number | null, number | null, number];

/** Each topic's facts as of `slot`: its latest point at or before it. */
export async function eventFactsAt(
  ctx: QueryContext,
  slot: string,
  ids: readonly string[],
): Promise<Map<string, EventFacts>> {
  if (ids.length === 0) return new Map();
  const rows = await ctx.db.values<Row>(sql`
    SELECT p.topic_id, p.state, p.early, p.heat, p.lead_hours, p.to_wave_hours, p.rising
    FROM event_points p
    WHERE p.topic_id IN ${among(ids)}
      AND p.slot = (SELECT MAX(x.slot) FROM event_points x
        WHERE x.topic_id = p.topic_id AND x.slot <= ${slot})`);
  return new Map(rows.map((r) => [r[0], facts(r)]));
}

function facts([, state, early, heat, leadHours, toWaveHours, rising]: Row): EventFacts {
  return { state, early, heat, leadHours, toWaveHours, rising: rising === 1 };
}

/**
 * The resonance band (ADR 0038, section 7): topics whose latest point by
 * `slot` is a resonance, highest early score first, then by id; at most
 * `limit`.
 */
export async function resonancesAt(
  ctx: QueryContext,
  slot: string,
  limit: number,
): Promise<{ id: string; facts: EventFacts; participants: number }[]> {
  if (limit <= 0) return [];
  const rows = await ctx.db.values<[...Row, number]>(sql`
    SELECT p.topic_id, p.state, p.early, p.heat, p.lead_hours, p.to_wave_hours, p.rising,
      p.participants
    FROM event_points p JOIN topics t ON t.id = p.topic_id
    WHERE t.merged_into IS NULL
      AND p.slot = (SELECT MAX(x.slot) FROM event_points x
        WHERE x.topic_id = p.topic_id AND x.slot <= ${slot})
      AND p.state = 'resonance'
    ORDER BY p.early DESC, p.topic_id
    LIMIT ${limit}`);
  return rows.map((r) => ({
    id: r[0],
    facts: facts([r[0], r[1], r[2], r[3], r[4], r[5], r[6]]),
    participants: r[7],
  }));
}
