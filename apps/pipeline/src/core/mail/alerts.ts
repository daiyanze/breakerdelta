import type { Settings } from "@bd/contracts";
import { drizzleOver } from "@bd/db";
import type { Database } from "@bd/ports";
import { alertItems, alertProgress, alertSends, deliveries, follows } from "@bd/private-db";
import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { localClock } from "./step.ts";

const PROGRESS = "events";

const TOPIC_TRIGGERS: Record<string, "rising" | "corrected" | "withdrawn"> = {
  wave_rising: "rising",
  corrected: "corrected",
  withdrawn: "withdrawn",
};

export interface CollectResult {
  events: number;
  items: number;
}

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

export function dayStart(ms: number, timeZone: string): number {
  const { day } = localClock(ms, timeZone);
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
