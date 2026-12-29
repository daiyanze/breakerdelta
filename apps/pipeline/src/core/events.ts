import type { GroupLabels, Settings } from "@bd/contracts";
import {
  DAY,
  evaluate,
  nextRevision,
  type Obs,
  type Params,
  type RadarGroup,
  slotStart,
  sourceHeatReferences,
  toObs,
  toParams,
} from "@bd/core";
import { type Db, topics } from "@bd/db";
import { eq, sql } from "drizzle-orm";
import { LAUNCH_GROUPS } from "../sources/launch-groups.ts";
import { heldTopics, latestAttention, windowEchoes } from "./compute.ts";

const UNLISTED: RadarGroup = {
  labels: { tier: "diffusion", kind: "community", role: "editorial" },
  participant: "community",
};
const GROUPS = new Map<string, RadarGroup>(
  LAUNCH_GROUPS.map((g) => [g.id, { labels: g.radar, participant: g.participant ?? "domain" }]),
);

export type EventState = "echo" | "resonance" | "wave" | "ebb" | "closed";

export interface EventsOutput {
  topics: number;
  states: Record<EventState, number>;
  written: number;
}

export interface EventRow {
  topicId: string;
  state: EventState;
  early: number;
  heat: number;
  peakHeat: number;
  waveAt: number | null;
  firstSeenAt: number;
  leadHours: number | null;
  toWaveHours: number | null;
  momentum: number;
  rising: boolean;
  participants: number;
  revision: number;
}

const CHUNK = 500;
function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

interface Previous {
  state: EventState;
  peakHeat: number;
  waveAt: number | null;
  revision: number;
  participants: number;
}

async function liveEvents(db: Db, slot: string, since: number) {
  const rows = await db.values<
    [
      string,
      string | null,
      string | null,
      number | null,
      number | null,
      number | null,
      number | null,
    ]
  >(sql`
    SELECT t.id, t.event_state, p.state, p.peak_heat, p.wave_at, p.revision, p.participants
    FROM topics t
    LEFT JOIN event_points p ON p.topic_id = t.id
      AND p.slot = (SELECT MAX(x.slot) FROM event_points x WHERE x.topic_id = t.id AND x.slot < ${slot})
    WHERE t.merged_into IS NULL AND t.imported_from IS NULL
      AND (p.state IS NULL OR p.state <> 'closed')
      AND (p.state IN ('resonance', 'wave', 'ebb')
        OR EXISTS (SELECT 1 FROM echoes e WHERE e.topic_id = t.id
          AND e.first_slot <= ${slot} AND e.first_seen_at >= ${since}))
    ORDER BY t.id`);
  return rows.map(([id, stored, state, peakHeat, waveAt, revision, participants]) => ({
    id,
    stored,
    previous:
      state === null
        ? null
        : ({
            state: state as EventState,
            peakHeat: peakHeat ?? 0,
            waveAt,
            revision: revision ?? 0,
            participants: participants ?? 0,
          } satisfies Previous),
  }));
}

async function observationsOf(
  db: Db,
  slot: string,
  ids: readonly string[],
  roles: Settings["groupRoles"],
): Promise<Map<string, Obs[]>> {
  const byTopic = new Map<string, Obs[]>();
  for (const part of chunks(ids)) {
    const rows = await db.values<
      [
        string,
        string,
        string,
        string,
        string,
        string | null,
        number | null,
        number,
        number,
        string | null,
      ]
    >(sql`
      SELECT e.topic_id, e.id, e.group_id, e.url, e.title, e.excerpt, e.published_at,
        e.first_seen_at,
        COALESCE((SELECT m.heat FROM echo_metrics m
          WHERE m.echo_id = e.id AND m.slot <= ${slot} ORDER BY m.slot DESC LIMIT 1), 0),
        e.scope
      FROM echoes e
      WHERE e.topic_id IN (SELECT value FROM json_each(${JSON.stringify(part)}))
        AND e.first_slot <= ${slot}
      ORDER BY e.id`);
    for (const [
      topicId,
      id,
      groupId,
      url,
      title,
      excerpt,
      publishedAt,
      firstSeenAt,
      heat,
      scope,
    ] of rows) {
      const obs = toObs(
        {
          id,
          groupId,
          url,
          title,
          excerpt,
          publishedAt,
          firstSeenAt,
          heat,
          scope: scope as "pass" | "block" | "unknown" | null,
        },
        GROUPS.get(groupId) ?? UNLISTED,
        roles[groupId] as GroupLabels["role"] | undefined,
      );
      if (obs === null) continue;
      const list = byTopic.get(topicId);
      if (list) list.push(obs);
      else byTopic.set(topicId, [obs]);
    }
  }
  return byTopic;
}

export async function radarNow(db: Db, slot: string): Promise<number> {
  const [row] = await db.values<[number | null]>(
    sql`SELECT MAX(first_seen_at) FROM echoes WHERE first_slot = ${slot}`,
  );
  return Math.max(slotStart(slot), row?.[0] ?? 0);
}

async function rowsInSlot(db: Db, slot: string): Promise<Set<string>> {
  const rows = await db.values<[string]>(
    sql`SELECT topic_id FROM event_points WHERE slot = ${slot}`,
  );
  return new Set(rows.map(([id]) => id));
}

export async function evaluateEvents(
  db: Db,
  slot: string,
  settings: Settings,
  opts: { ignoreSourceDates?: boolean; gateOpen?: boolean } = {},
) {
  const params = toParams(opts.ignoreSourceDates ? { ...settings, staleHours: 0 } : settings);
  const now = await radarNow(db, slot);
  const live = await liveEvents(db, slot, now - params.closeDays * DAY);
  const ids = live.map((t) => t.id);
  const [byTopic, attention, held, refRows] = await Promise.all([
    observationsOf(db, slot, ids, settings.groupRoles),
    latestAttention(db, slot, ids),
    heldTopics(db, slot),
    params.heatNormalisation === "source"
      ? windowEchoes(db, slot, now - params.heatReferenceDays * DAY)
      : Promise.resolve([]),
  ]);
  const heatReference =
    params.heatNormalisation === "source"
      ? sourceHeatReferences(
          refRows.map((r) => ({ source: r.groupId, hits: r.heat })),
          params,
        )
      : undefined;
  const shut: Params = { ...params, attentionThreshold: Math.max(1, params.attentionThreshold) };
  return live.map((topic) => {
    const prev = topic.previous;
    const hold = held.has(topic.id);
    const ev = evaluate(
      {
        observations: byTopic.get(topic.id) ?? [],
        previous:
          prev === null
            ? null
            : { state: prev.state, peakHeat: prev.peakHeat, waveAt: prev.waveAt },
        now,
        attention: hold
          ? null
          : opts.gateOpen
            ? undefined
            : (attention.get(topic.id)?.score ?? null),
        heatReference,
      },
      hold ? shut : params,
    );
    const row: EventRow = {
      topicId: topic.id,
      state: ev.state,
      early: ev.early.score,
      heat: ev.heat,
      peakHeat: ev.peakHeat,
      waveAt: ev.waveAt,
      firstSeenAt: ev.lead.firstSeenAt,
      leadHours: ev.lead.leadHours,
      toWaveHours: ev.lead.toWaveHours,
      momentum: ev.momentum,
      rising: ev.rising,
      participants: ev.participants,
      revision: nextRevision(prev, ev),
    };
    return {
      row,
      previous: prev,
      stored: topic.stored,
      echoes: byTopic.get(topic.id)?.length ?? 0,
    };
  });
}

export async function writeEvents(
  db: Db,
  slot: string,
  settings: Settings,
  opts: { ignoreSourceDates?: boolean } = {},
) {
  const results = await evaluateEvents(db, slot, settings, opts);
  const here = await rowsInSlot(db, slot);
  const points = results
    .filter(
      (r) =>
        r.row.state !== "echo" ||
        r.previous === null ||
        r.previous.revision !== r.row.revision ||
        r.previous.peakHeat !== r.row.peakHeat ||
        here.has(r.row.topicId),
    )
    .map((r) => r.row);
  const changed = results.filter((r) => r.stored !== r.row.state);
  const writes = [
    ...chunks(points).map((part) =>
      db.run(sql`INSERT INTO event_points
          (slot, topic_id, state, early, heat, peak_heat, wave_at, first_seen_at, lead_hours,
            to_wave_hours, momentum, rising, participants, revision)
        SELECT ${slot}, json_extract(value, '$.topicId'), json_extract(value, '$.state'),
          json_extract(value, '$.early'), json_extract(value, '$.heat'),
          json_extract(value, '$.peakHeat'), json_extract(value, '$.waveAt'),
          json_extract(value, '$.firstSeenAt'), json_extract(value, '$.leadHours'),
          json_extract(value, '$.toWaveHours'), json_extract(value, '$.momentum'),
          json_extract(value, '$.rising'), json_extract(value, '$.participants'),
          json_extract(value, '$.revision')
        FROM json_each(${JSON.stringify(part)}) WHERE true
        ON CONFLICT (slot, topic_id) DO UPDATE SET state = excluded.state,
          early = excluded.early, heat = excluded.heat, peak_heat = excluded.peak_heat,
          wave_at = excluded.wave_at, first_seen_at = excluded.first_seen_at,
          lead_hours = excluded.lead_hours, to_wave_hours = excluded.to_wave_hours,
          momentum = excluded.momentum, rising = excluded.rising,
          participants = excluded.participants, revision = excluded.revision`),
    ),
    ...changed.map((r) =>
      db.update(topics).set({ eventState: r.row.state }).where(eq(topics.id, r.row.topicId)),
    ),
  ];
  const [first, ...rest] = writes;
  if (first) await db.batch([first, ...rest]);
  const states: Record<EventState, number> = { echo: 0, resonance: 0, wave: 0, ebb: 0, closed: 0 };
  for (const r of results) states[r.row.state]++;
  const output: EventsOutput = { topics: results.length, states, written: points.length };
  return { output, results, written: new Set(points.map((p) => p.topicId)) };
}
