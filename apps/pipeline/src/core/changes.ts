import { slotId, slotStart } from "@bd/core";
import { type Db, wavePoints } from "@bd/db";
import { asc, eq, sql } from "drizzle-orm";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";

export interface ChangesOutput {
  rising: string[];
  wentFlat: string[];
}

const DAY_MS = 86_400_000;
const CHUNK = 500;

function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

interface Point {
  slot: string;
  state: string;
  height: number;
}

const dayBefore = (slot: string) => slotId(slotStart(slot) - DAY_MS, 1);

const baseHeight = (p: Point | null) => (p !== null && p.state === "up" ? p.height : null);

const parse = (json: string | null): Point | null => (json === null ? null : JSON.parse(json));

const previous = sql<
  string | null
>`(SELECT json_object('slot', p.slot, 'state', p.state, 'height', p.height)
  FROM wave_points p WHERE p.topic_id = wave_points.topic_id AND p.slot < wave_points.slot
  ORDER BY p.slot DESC LIMIT 1)`;

const latestBy = (cut: string) =>
  sql<string | null>`(SELECT json_object('slot', b.slot, 'state', b.state, 'height', b.height)
    FROM wave_points b WHERE b.topic_id = wave_points.topic_id AND b.slot <= ${cut}
    ORDER BY b.slot DESC LIMIT 1)`;

async function pointsAt(db: Db, slot: string, ids?: readonly string[]) {
  const parts = ids === undefined ? [undefined] : chunks(ids);
  const out = [];
  for (const part of parts) {
    const rows = await db
      .select({
        topicId: wavePoints.topicId,
        state: wavePoints.state,
        height: wavePoints.height,
        newParticipants: wavePoints.newParticipants,
        prev: previous,
        base: latestBy(dayBefore(slot)),
      })
      .from(wavePoints)
      .where(
        part === undefined
          ? eq(wavePoints.slot, slot)
          : sql`${wavePoints.slot} = ${slot}
              AND ${wavePoints.topicId} IN (SELECT value FROM json_each(${JSON.stringify(part)}))`,
      )
      .orderBy(asc(wavePoints.topicId));
    for (const r of rows) out.push({ ...r, prev: parse(r.prev), base: parse(r.base) });
  }
  return out;
}

async function radarRising(db: Db, slot: string): Promise<Set<string>> {
  const rows = await db.values<[string]>(sql`
    SELECT p.topic_id FROM event_points p
    WHERE p.slot = ${slot} AND p.state = 'wave' AND p.rising = 1
      AND COALESCE((SELECT b.rising FROM event_points b WHERE b.topic_id = p.topic_id
        AND b.slot < ${slot} ORDER BY b.slot DESC LIMIT 1), 0) = 0
    ORDER BY p.topic_id`);
  return new Set(rows.map(([id]) => id));
}

export function changesStep(): Step {
  return {
    name: "changes",
    async run(ctx): Promise<ChangesOutput> {
      const { settings } = await readSettings(ctx.db, ctx.now());
      const rows = await pointsAt(ctx.db, ctx.slot);

      const wentFlat = rows.filter((r) => r.state === "flat" && r.prev?.state === "up");

      const turned = await radarRising(ctx.db, ctx.slot);
      const rising = rows.filter((r) => r.state === "up" && turned.has(r.topicId));

      const events = [
        ...rising.map((r) => ({
          type: "wave_rising",
          topicId: r.topicId,
          detail: JSON.stringify({
            from: baseHeight(r.base),
            to: r.height,
            newParticipants: r.newParticipants,
            hours: settings.momentumHours,
          }),
        })),
        ...wentFlat.map((r) => ({ type: "went_flat", topicId: r.topicId, detail: null })),
      ];
      const at = slotStart(ctx.slot);
      const writes = chunks(events).map((part) =>
        ctx.db.run(sql`INSERT INTO events (type, topic_id, slot, at, detail)
          SELECT json_extract(value, '$.type'), json_extract(value, '$.topicId'), ${ctx.slot}, ${at},
            json_extract(value, '$.detail')
          FROM json_each(${JSON.stringify(part)}) WHERE true
          ON CONFLICT DO NOTHING`),
      );
      const [first, ...rest] = writes;
      if (first) await ctx.db.batch([first, ...rest]);

      return { rising: rising.map((r) => r.topicId), wentFlat: wentFlat.map((r) => r.topicId) };
    },
  };
}
