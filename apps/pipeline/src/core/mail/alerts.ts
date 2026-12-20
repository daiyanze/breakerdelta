/**
 * Wave alerts by email (ADR 0041): a reader follows a category or one wave
 * and is told, by email, when something happens to it. Email only; at most
 * `alertMailsPerDay` alert emails a reader per day in `timeZone`, the
 * reports not counted.
 *
 * - `collectAlerts` reads the content database's `events` after the last
 *   one it read (`alert_progress`) and writes one `alert_items` row per
 *   reader and event they are told of: a wave formed in a category they
 *   follow (`category`), a wave they follow rose (`rising`) or had its
 *   summary corrected (`corrected`) or withdrawn (`withdrawn`). A followed
 *   wave that went flat is unfollowed. The first call reads nothing: it
 *   starts at the newest event, so turning alerts on does not mail the
 *   past.
 * - `queueAlerts` gives the readers with waiting items one `alert_sends`
 *   row per run and a delivery each, unless they had their alert emails for
 *   the day; their items then wait for the next day's first.
 *
 * Whether a wave formed or rose is the pipeline's (invariant 1): this only
 * reads the events the commit and changes steps wrote. Never logs an
 * address.
 */
import type { Settings } from "@bd/contracts";
import { drizzleOver } from "@bd/db";
import type { Database } from "@bd/ports";
import { alertItems, alertProgress, alertSends, deliveries, follows } from "@bd/private-db";
import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { localClock } from "./step.ts";

const PROGRESS = "events";

/** The trigger an event type gives a follow of that kind. */
const TOPIC_TRIGGERS: Record<string, "rising" | "corrected" | "withdrawn"> = {
  wave_rising: "rising",
  corrected: "corrected",
  withdrawn: "withdrawn",
};

export interface CollectResult {
  /** Events read this time. */
  events: number;
  /** Items written: readers times the events they are told of. */
  items: number;
}

/** Reads the events after the last read and writes the readers' alert items. */
export async function collectAlerts(
  privateDb: Database,
  contentDb: Database,
  now: number,
): Promise<CollectResult> {
  const priv = drizzleOver(privateDb);
  const content = drizzleOver(contentDb);
  const progress = await priv
    .select({ last: alertProgress.lastEventId })
    .from(alertProgress)
    .where(eq(alertProgress.name, PROGRESS))
    .get();
  if (progress === undefined) {
    const newest = await content.values<[number | null]>(sql`SELECT max(id) FROM events`);
    await priv
      .insert(alertProgress)
      .values({ name: PROGRESS, lastEventId: Number(newest[0]?.[0] ?? 0) })
      .onConflictDoNothing();
    return { events: 0, items: 0 };
  }
  const rows = await content.values<[number, string, string, string | null]>(sql`
    SELECT e.id, e.type, e.topic_id, t.category FROM events e JOIN topics t ON t.id = e.topic_id
    WHERE e.id > ${progress.last}
      AND e.type IN ('wave_formed', 'wave_rising', 'corrected', 'withdrawn', 'went_flat')
    ORDER BY e.id`);
  let items = 0;
  for (const [id, type, topicId, category] of rows) {
    const eventId = Number(id);
    if (type === "went_flat") {
      await priv.delete(follows).where(and(eq(follows.kind, "topic"), eq(follows.target, topicId)));
      continue;
    }
    const [kind, target, trigger] =
      type === "wave_formed"
        ? (["category", category, "category"] as const)
        : (["topic", topicId, TOPIC_TRIGGERS[type]] as const);
    if (target === null || trigger === undefined) continue;
    // Every confirmed, unstopped reader who follows it, in one statement.
    const written = await privateDb.run(
      `INSERT INTO alert_items (subscriber_id, event_id, trigger, topic_id, send_id, created_at)
       SELECT f.subscriber_id, ?, ?, ?, NULL, ? FROM follows f
       JOIN subscribers s ON s.id = f.subscriber_id
       WHERE f.kind = ? AND f.target = ? AND s.status = 'confirmed' AND s.stopped_at IS NULL
       ON CONFLICT DO NOTHING`,
      eventId,
      trigger,
      topicId,
      now,
      kind,
      target,
    );
    items += written.changes;
  }
  const last = rows.at(-1);
  if (last !== undefined) {
    await priv
      .update(alertProgress)
      .set({ lastEventId: Number(last[0]) })
      .where(eq(alertProgress.name, PROGRESS));
  }
  return { events: rows.length, items };
}

/** The first instant of the local day `ms` is in, in `timeZone`. */
export function dayStart(ms: number, timeZone: string): number {
  const { day } = localClock(ms, timeZone);
  // The local midnight is within a day before `ms`; step back to it by the
  // zone's offset at that moment, then check the clock once more (a change
  // of clocks that day moves it by the change).
  const midnightUtc = Date.parse(`${day}T00:00:00Z`);
  const offset = (at: number) => {
    const c = localClock(at, timeZone);
    const asUtc = Date.parse(`${c.day}T${c.hhmm}:00Z`);
    return asUtc - Math.floor(at / 60_000) * 60_000;
  };
  let start = midnightUtc - offset(midnightUtc);
  start = midnightUtc - offset(start);
  return start;
}

/**
 * One alert send for this run: every reader with waiting items who has had
 * fewer than `alertMailsPerDay` alert emails today gets a delivery, and
 * their waiting items go in it. Returns how many readers were queued.
 */
export async function queueAlerts(
  privateDb: Database,
  settings: Pick<Settings, "alertMailsPerDay" | "timeZone">,
  now: number,
): Promise<{ sendId: string | null; queued: number }> {
  const priv = drizzleOver(privateDb);
  const waiting = await priv
    .selectDistinct({ id: alertItems.subscriberId })
    .from(alertItems)
    .where(isNull(alertItems.sendId))
    .all();
  if (waiting.length === 0) return { sendId: null, queued: 0 };
  const since = dayStart(now, settings.timeZone);
  const ids = waiting.map((w) => w.id);
  const today = await priv
    .select({ id: deliveries.subscriberId, n: sql<number>`count(*)` })
    .from(deliveries)
    .innerJoin(alertSends, eq(alertSends.id, deliveries.sendId))
    .where(and(gte(alertSends.createdAt, since), inArray(deliveries.subscriberId, ids)))
    .groupBy(deliveries.subscriberId)
    .all();
  const had = new Map(today.map((t) => [t.id, Number(t.n)]));
  const readers = ids.filter((id) => (had.get(id) ?? 0) < settings.alertMailsPerDay);
  if (readers.length === 0) return { sendId: null, queued: 0 };
  const sendId = crypto.randomUUID();
  await priv.insert(alertSends).values({ id: sendId, status: "sending", createdAt: now });
  for (const id of readers) {
    await priv
      .insert(deliveries)
      .values({ sendId, subscriberId: id, status: "queued", attempts: 0, updatedAt: now })
      .onConflictDoNothing();
    await priv
      .update(alertItems)
      .set({ sendId })
      .where(and(eq(alertItems.subscriberId, id), isNull(alertItems.sendId)));
  }
  return { sendId, queued: readers.length };
}

/** The items one alert email to one reader carries, oldest first. */
export async function alertItemsFor(
  privateDb: Database,
  sendId: string,
  subscriberId: string,
): Promise<{ trigger: string; topicId: string }[]> {
  const priv = drizzleOver(privateDb);
  return priv
    .select({ trigger: alertItems.trigger, topicId: alertItems.topicId })
    .from(alertItems)
    .where(and(eq(alertItems.sendId, sendId), eq(alertItems.subscriberId, subscriberId)))
    .orderBy(alertItems.eventId)
    .all();
}
