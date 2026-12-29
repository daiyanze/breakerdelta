/**
 * The compute step (M1-13, #29; ADR 0038, section 6): radar decides each
 * topic's state, score and rank. `writeEvents` evaluates every live topic and
 * writes `event_points`; this module then writes the columns the site
 * reads from radar's results:
 *
 * - **`wave_points`**, for every topic whose `event_points` row was written:
 *   `state` is radar's mapped to the site's three (`v2State`: `wave` -> `up`, an `ebb`
 *   or `closed` wave -> `flat`, the rest -> `echo`), `height` is radar's
 *   heat, `rank` the heat rank among waves (`rankWaves`, radar's digest
 *   order), `source_count` radar's participants, `echo_count` radar's
 *   observations (off-scope echoes left out), `new_participants` radar's
 *   momentum for a wave.
 * - **`topics`**: `state` as above; `formed_at` the time radar first made
 *   it a wave (`waveAt`), `went_flat_at` the slot's start when it first
 *   leaves the board, kept after.
 * - A topic still `up` that radar no longer evaluates (closed or never
 *   live in radar, as at the switch) gets a point in its mapped state from
 *   `topics.event_state`, so it leaves the board through the changes step
 *   like any other.
 *
 * Every number is radar's; this module maps and writes. A retried slot
 * writes the same rows: radar's inputs are stored rows (`events.ts`).
 *
 * **Time** is the slot's start (`slotStart`), not the clock. Setting
 * `formed_at` here does not write the wave's `wave_formed` event: the commit
 * step writes it with the first summary (#34; owner's decision, 2026-11-24).
 * The board shows a wave before its summary exists.
 */
import type { Settings } from "@bd/contracts";
import {
  HOUR,
  rankByRise,
  rankWaves,
  riseScores,
  roundScore,
  slotId,
  slotStart,
  type TopicState,
  v2State,
} from "@bd/core";
import { type Db, echoes, topics } from "@bd/db";
import { asc, eq, sql } from "drizzle-orm";
import { type EventState, type EventsOutput, writeEvents } from "./events.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";

/** What the step returns; the runner stores it in `run_steps.output`. */
export interface ComputeOutput {
  /**
   * Points written in this slot.
   */
  topics: number;
  /** Of those, the ones up after this run. */
  up: number;
  /** Topics that became a wave in this slot. */
  formed: string[];
  /** Waves that went flat in this slot. */
  wentFlat: string[];
  /** radar's results: how many topics it evaluated, by state, and the rows written. */
  events: EventsOutput;
}

/** Ids per `json_each` parameter, as in ingest. */
const CHUNK = 500;

function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

/** The heat of an echo's latest metrics row from `slot` or earlier; 0 when none. */
const heatAt = (slot: string) =>
  sql<number>`COALESCE((SELECT m.heat FROM echo_metrics m
    WHERE m.echo_id = ${echoes.id} AND m.slot <= ${slot}
    ORDER BY m.slot DESC LIMIT 1), 0)`;

/**
 * The topics the belong step keeps from forming in `slot` (ADR 0047). One
 * that has formed is not among them: an editor merged a wave into it since.
 */
export async function heldTopics(db: Db, slot: string): Promise<Set<string>> {
  const rows = await db.values<[string]>(sql`SELECT h.topic_id FROM topic_holds h
    JOIN topics t ON t.id = h.topic_id WHERE h.slot = ${slot} AND t.formed_at IS NULL`);
  return new Set(rows.map(([id]) => id));
}

/**
 * The topics a step before compute looks at in `slot`: not merged away, not
 * imported (ADR 0029), and up, or with an echo first seen since `since`, or
 * already given an up or flat point in this slot (so a retry sees the same).
 */
export async function liveTopics(
  db: Db,
  slot: string,
  since: number,
): Promise<{ id: string; state: TopicState }[]> {
  return db
    .select({ id: topics.id, state: topics.state })
    .from(topics)
    .where(
      sql`${topics.mergedInto} IS NULL AND ${topics.importedFrom} IS NULL
        AND (${topics.state} = 'up'
          OR EXISTS (SELECT 1 FROM echoes e WHERE e.topic_id = ${topics.id}
            AND e.first_slot <= ${slot} AND e.first_seen_at >= ${since})
          OR EXISTS (SELECT 1 FROM wave_points w WHERE w.slot = ${slot}
            AND w.topic_id = ${topics.id} AND w.state <> 'echo'))`,
    )
    .orderBy(asc(topics.id));
}

/**
 * Each topic's latest attention round at or before `slot` (#675): the
 * floor of the mean of its votes in the latest slot it was scored in
 * (`roundScore`), that slot, and the participants it was scored at. A topic
 * never scored is absent.
 */
export async function latestAttention(db: Db, slot: string, ids: readonly string[]) {
  const found = new Map<
    string,
    { slot: string; score: number; participants: number; votes: number }
  >();
  for (const part of chunks(ids)) {
    const rows = await db.values<[string, string, number, number]>(sql`
      SELECT a.topic_id, a.slot, a.score, a.participants FROM topic_attention a
      WHERE a.topic_id IN (SELECT value FROM json_each(${JSON.stringify(part)}))
        AND a.slot = (SELECT MAX(x.slot) FROM topic_attention x
          WHERE x.topic_id = a.topic_id AND x.slot <= ${slot})
      ORDER BY a.topic_id, a.vote`);
    const votes = new Map<string, { slot: string; scores: number[]; participants: number }>();
    for (const [id, at, score, participants] of rows) {
      const v = votes.get(id);
      if (v) v.scores.push(score);
      else votes.set(id, { slot: at, scores: [score], participants });
    }
    for (const [id, v] of votes) {
      found.set(id, {
        slot: v.slot,
        score: roundScore(v.scores) ?? 0,
        participants: v.participants,
        votes: v.scores.length,
      });
    }
  }
  return found;
}

/** Every echo first seen in the window, any topic or none: the heat references' input. */
export async function windowEchoes(db: Db, slot: string, since: number) {
  return db
    .select({ groupId: echoes.groupId, heat: heatAt(slot) })
    .from(echoes)
    .where(sql`${echoes.firstSlot} <= ${slot} AND ${echoes.firstSeenAt} >= ${since}`);
}

interface Point {
  topicId: string;
  state: "echo" | "up" | "flat";
  height: number;
  rank: number | null;
  sourceCount: number;
  echoCount: number;
  newParticipants: number | null;
}

/**
 * Topics still `up` that radar did not evaluate in this slot, or that a
 * first attempt of the slot already gave a point as such (so a retry
 * writes the same), with their event state.
 */
async function strandedWaves(db: Db, slot: string, evaluated: ReadonlySet<string>) {
  const rows = await db.values<[string, string, string | null, number | null, number | null]>(sql`
    SELECT t.id, t.state, t.event_state, t.formed_at, t.went_flat_at FROM topics t
    WHERE t.merged_into IS NULL AND t.imported_from IS NULL
      AND (t.state = 'up' OR EXISTS (SELECT 1 FROM wave_points w
        WHERE w.slot = ${slot} AND w.topic_id = t.id))
    ORDER BY t.id`);
  return rows.filter(([id]) => !evaluated.has(id));
}

/**
 * Each wave's rise score at `now` (`riseScores`, owner 2026-12-21), from
 * the stored `event_points` of the runs back to twice `riseHours` (and one
 * run older, for the comparison of the window's first run). This slot's
 * points are written already (`writeEvents`).
 */
async function risesAt(db: Db, now: number, riseHours: number): Promise<Map<string, number>> {
  const from = now - 3 * riseHours * HOUR;
  // Slot ids sort as their times do (minute ids, "20261220T0500").
  const lo = slotId(from, 1);
  const hi = slotId(now, 1);
  const rows = await db.values<[string, string | null, number | null]>(sql`
    SELECT r.slot, p.topic_id, p.heat
    FROM (SELECT DISTINCT slot FROM event_points WHERE slot >= ${lo} AND slot <= ${hi}) r
    LEFT JOIN event_points p ON p.slot = r.slot AND p.state IN ('wave', 'ebb')
    ORDER BY r.slot, p.topic_id`);
  const runs: number[] = [];
  const points: { at: number; topicId: string; heat: number }[] = [];
  for (const [slot, topicId, heat] of rows) {
    const at = slotStart(slot);
    if (at < from || at > now) continue;
    runs.push(at);
    if (topicId !== null && heat !== null) points.push({ at, topicId, heat });
  }
  return riseScores(points, runs, now, riseHours);
}

async function compute(
  db: Db,
  slot: string,
  settings: Settings,
  opts: { ignoreSourceDates?: boolean },
): Promise<ComputeOutput> {
  const nowMs = slotStart(slot);
  const { output, results, written } = await writeEvents(db, slot, settings, opts);
  const ids = results.map((r) => r.row.topicId);
  const before = new Map<
    string,
    { state: string; formedAt: number | null; wentFlatAt: number | null }
  >();
  for (const part of chunks(ids)) {
    const rows = await db.values<[string, string, number | null, number | null]>(sql`
      SELECT id, state, formed_at, went_flat_at FROM topics
      WHERE id IN (SELECT value FROM json_each(${JSON.stringify(part)}))`);
    for (const [id, state, formedAt, wentFlatAt] of rows)
      before.set(id, { state, formedAt, wentFlatAt });
  }

  const events = results.map((r) => ({
    event: r.row.topicId,
    state: r.row.state,
    heat: r.row.heat,
  }));
  const ranked =
    settings.waveRankOrder === "rise"
      ? rankByRise(events, await risesAt(db, nowMs, settings.riseHours))
      : rankWaves(events);
  const rank = new Map(ranked.map((e, i) => [e.event, i + 1]));
  const points: Point[] = results
    .filter((r) => written.has(r.row.topicId))
    .map((r) => ({
      topicId: r.row.topicId,
      state: v2State(r.row.state, r.row.waveAt),
      height: r.row.heat,
      rank: rank.get(r.row.topicId) ?? null,
      sourceCount: r.row.participants,
      echoCount: r.echoes,
      newParticipants: r.row.state === "wave" ? r.row.momentum : null,
    }));

  type Next = {
    id: string;
    state: "echo" | "up" | "flat";
    formedAt: number | null;
    wentFlatAt: number | null;
  };
  const next: Next[] = results.map((r) => {
    const was = before.get(r.row.topicId);
    const state = v2State(r.row.state, r.row.waveAt);
    // The first time it leaves the board; kept after (ADR 0038, section 6).
    const wentFlatAt = was?.wentFlatAt ?? (state === "flat" ? nowMs : null);
    return { id: r.row.topicId, state, formedAt: r.row.waveAt, wentFlatAt };
  });

  const evaluated = new Set(ids);
  for (const [id, stored, eventState, formedAt, wentFlatAt] of await strandedWaves(
    db,
    slot,
    evaluated,
  )) {
    const state = v2State((eventState ?? "echo") as EventState, formedAt);
    points.push({
      topicId: id,
      state,
      height: 0,
      rank: null,
      sourceCount: 0,
      echoCount: 0,
      newParticipants: null,
    });
    next.push({ id, state, formedAt, wentFlatAt: wentFlatAt ?? (state === "flat" ? nowMs : null) });
    before.set(id, { state: stored, formedAt, wentFlatAt });
  }

  const changed = next.filter((n) => {
    const was = before.get(n.id);
    return (
      was === undefined ||
      was.state !== n.state ||
      was.formedAt !== n.formedAt ||
      was.wentFlatAt !== n.wentFlatAt
    );
  });
  const writes = [
    ...chunks(points).map((part) =>
      db.run(sql`INSERT INTO wave_points
          (slot, topic_id, state, height, rank, source_count, echo_count, new_participants)
        SELECT ${slot}, json_extract(value, '$.topicId'), json_extract(value, '$.state'),
          json_extract(value, '$.height'), json_extract(value, '$.rank'),
          json_extract(value, '$.sourceCount'), json_extract(value, '$.echoCount'),
          json_extract(value, '$.newParticipants')
        FROM json_each(${JSON.stringify(part)}) WHERE true
        ON CONFLICT (slot, topic_id) DO UPDATE SET state = excluded.state,
          height = excluded.height, rank = excluded.rank,
          source_count = excluded.source_count, echo_count = excluded.echo_count,
          new_participants = excluded.new_participants`),
    ),
    ...changed.map((n) =>
      db
        .update(topics)
        .set({ state: n.state, formedAt: n.formedAt, wentFlatAt: n.wentFlatAt })
        .where(eq(topics.id, n.id)),
    ),
  ];
  const [first, ...rest] = writes;
  if (first) await db.batch([first, ...rest]);

  // From radar's previous row (read before the slot), so a retry returns the same.
  return {
    events: output,
    topics: points.length,
    up: ranked.length,
    formed: results
      .filter((r) => r.row.waveAt !== null && (r.previous?.waveAt ?? null) === null)
      .map((r) => r.row.topicId),
    wentFlat: results
      .filter(
        (r) => r.previous?.state === "wave" && (r.row.state === "ebb" || r.row.state === "closed"),
      )
      .map((r) => r.row.topicId),
  };
}

/**
 * `settings`: the settings to compute with instead of the current ones. A
 * desk correction's recount passes those the slot was computed with (#77),
 * so a change saved since still takes effect from the next run only.
 */
export function computeStep(
  opts: {
    settings?: Settings;
    /** Recorded fixtures' dates are the recording's: no echo is stale (#655). */
    ignoreSourceDates?: boolean;
  } = {},
): Step {
  return {
    name: "compute",
    async run(ctx): Promise<ComputeOutput> {
      const settings = opts.settings ?? (await readSettings(ctx.db, ctx.now())).settings;
      return compute(ctx.db, ctx.slot, settings, {
        ignoreSourceDates: opts.ignoreSourceDates === true,
      });
    },
  };
}
