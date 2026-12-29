import { slotStart } from "@bd/core";
import { type Db, runSteps, settingsHistory, topics, wavePoints } from "@bd/db";
import { and, asc, desc, eq, isNull, lte, sql } from "drizzle-orm";
import { computeStep } from "./compute.ts";

export interface Difference {
  table: "point" | "topic";
  slot?: string;
  topicId: string;
  field: string;
  stored: string | number | null;
  rebuilt: string | number | null;
}

export interface RebuildResult {
  slots: string[];
  points: number;
  topics: number;
  differences: Difference[];
}

export interface PointRow {
  slot: string;
  topic_id: string;
  state: string;
  height: number;
  rank: number | null;
  source_count: number;
  echo_count: number;
}

interface TopicRow {
  id: string;
  state: string;
  formed_at: number | null;
  went_flat_at: number | null;
}

const POINT_FIELDS = ["state", "height", "rank", "source_count", "echo_count"] as const;
const TOPIC_FIELDS = ["state", "formed_at", "went_flat_at"] as const;

const readPoints = (db: Db): Promise<PointRow[]> =>
  db
    .select({
      slot: wavePoints.slot,
      topic_id: wavePoints.topicId,
      state: wavePoints.state,
      height: wavePoints.height,
      rank: wavePoints.rank,
      source_count: wavePoints.sourceCount,
      echo_count: wavePoints.echoCount,
    })
    .from(wavePoints)
    .orderBy(asc(wavePoints.slot), asc(wavePoints.topicId));

const readTopics = (db: Db): Promise<TopicRow[]> =>
  db
    .select({
      id: topics.id,
      state: topics.state,
      formed_at: topics.formedAt,
      went_flat_at: topics.wentFlatAt,
    })
    .from(topics)
    .where(isNull(topics.importedFrom))
    .orderBy(asc(topics.id));

export async function computeSlots(db: Db): Promise<{ slot: string; at: number }[]> {
  const [done, pointSlots] = await Promise.all([
    db
      .select({ slot: runSteps.slot, finishedAt: runSteps.finishedAt })
      .from(runSteps)
      .where(and(eq(runSteps.step, "compute"), eq(runSteps.status, "done"))),
    db.selectDistinct({ slot: wavePoints.slot }).from(wavePoints),
  ]);
  const at = new Map<string, number>();
  for (const { slot } of pointSlots) at.set(slot, slotStart(slot));
  for (const { slot, finishedAt } of done) at.set(slot, finishedAt);
  return [...at]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([slot, time]) => ({ slot, at: time }));
}

export async function settingsAt(db: Db, at: number): Promise<string | null> {
  const row = await db
    .select({ json: settingsHistory.json })
    .from(settingsHistory)
    .where(lte(settingsHistory.changedAt, at))
    .orderBy(desc(settingsHistory.changedAt), desc(settingsHistory.id))
    .limit(1)
    .get();
  return row?.json ?? null;
}

export function diffRows<T extends object>(
  table: Difference["table"],
  stored: readonly T[],
  rebuilt: readonly T[],
  key: (row: T) => { slot?: string; topicId: string },
  fields: readonly (keyof T & string)[],
): Difference[] {
  const id = (row: T) => {
    const k = key(row);
    return `${k.slot ?? ""}\u0000${k.topicId}`;
  };
  const byId = new Map(rebuilt.map((r) => [id(r), r]));
  const out: Difference[] = [];
  const where = (row: T) => {
    const k = key(row);
    return k.slot === undefined ? { topicId: k.topicId } : { slot: k.slot, topicId: k.topicId };
  };
  for (const s of stored) {
    const r = byId.get(id(s));
    byId.delete(id(s));
    if (!r) {
      out.push({ table, ...where(s), field: "row", stored: "present", rebuilt: null });
      continue;
    }
    for (const f of fields) {
      const a = s[f] as string | number | null;
      const b = r[f] as string | number | null;
      if (a !== b) out.push({ table, ...where(s), field: f, stored: a, rebuilt: b });
    }
  }
  for (const r of byId.values()) {
    out.push({ table, ...where(r), field: "row", stored: null, rebuilt: "present" });
  }
  return out;
}

export async function rebuild(stored: Db, scratch: Db): Promise<RebuildResult> {
  const [points, topicRows, slots] = await Promise.all([
    readPoints(stored),
    readTopics(stored),
    computeSlots(stored),
  ]);

  await scratch.batch([
    scratch.run(sql`DELETE FROM wave_points`),
    scratch.run(sql`DELETE FROM event_points`),
    scratch.run(
      sql`UPDATE topics SET state = 'echo', event_state = NULL, formed_at = NULL, went_flat_at = NULL
        WHERE imported_from IS NULL`,
    ),
  ]);
  const step = computeStep();
  for (const { slot, at } of slots) {
    const json = await settingsAt(stored, at);
    if (json !== null) {
      await scratch.run(sql`UPDATE settings SET json = ${json}, updated_at = ${at} WHERE id = 1`);
    }
    await step.run({ slot, db: scratch, now: () => at, outputs: new Map() });
  }

  const [rebuiltPoints, rebuiltTopics] = await Promise.all([
    readPoints(scratch),
    readTopics(scratch),
  ]);
  return {
    slots: slots.map((s) => s.slot),
    points: points.length,
    topics: topicRows.length,
    differences: [
      ...diffRows(
        "point",
        withoutRepeatedEchoes(points),
        withoutRepeatedEchoes(rebuiltPoints),
        (p) => ({ slot: p.slot, topicId: p.topic_id }),
        POINT_FIELDS,
      ),
      ...diffRows("topic", topicRows, rebuiltTopics, (t) => ({ topicId: t.id }), TOPIC_FIELDS),
    ],
  };
}

export function withoutRepeatedEchoes(rows: readonly PointRow[]): PointRow[] {
  const last = new Map<string, PointRow>();
  return rows.filter((row) => {
    const before = last.get(row.topic_id);
    last.set(row.topic_id, row);
    return !(
      row.state === "echo" &&
      before?.state === "echo" &&
      before.source_count === row.source_count &&
      before.echo_count === row.echo_count
    );
  });
}

export function formatDifference(d: Difference): string {
  const where = d.slot === undefined ? `topic ${d.topicId}` : `point ${d.slot} ${d.topicId}`;
  return `${where} ${d.field}: stored ${String(d.stored)}, rebuilt ${String(d.rebuilt)}`;
}
