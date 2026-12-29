import type { Settings } from "@bd/contracts";
import { drizzleOver } from "@bd/db";
import type { Database, MailOutcome, MailTransport, OutgoingMail } from "@bd/ports";
import {
  alertSends,
  deliveries,
  monthlySends,
  readerLanguage,
  sends,
  subscribers,
} from "@bd/private-db";
import { and, eq, inArray, lt, or, sql } from "drizzle-orm";
import { getsReport } from "../subscribe/subscriptions.ts";

export type EditionKind = "morning" | "weekly";

export type QueueSettings = Pick<
  Settings,
  "mailBatchSize" | "mailMaxAttempts" | "mailBouncesToStop"
> &
  Partial<Pick<Settings, "mailSendingLeaseMinutes">>;

export const SENDING = "sending";

export interface QueuedReader {
  id: string;
  email: string;
  lang: string;
  edition: string;
  tokenKey: string;
  addedVia: string;
  addedBy: string | null;
  first: boolean;
}

export interface QueuedSend {
  id: string;
  kind: string;
  editionKey: string | null;
  content: string | null;
}

export type RenderMail = (
  reader: QueuedReader,
  send: QueuedSend,
) => Promise<Omit<OutgoingMail, "to" | "from">>;

export interface DrainResult {
  sent: number;
  bounced: number;
  failed: number;
  stopped: number;
}

export async function queueEdition(
  database: Database,
  kind: EditionKind,
  editionKey: string,
  now: number,
): Promise<{ sendId: string; queued: number }> {
  const db = drizzleOver(database);
  await db
    .insert(sends)
    .values({ id: crypto.randomUUID(), kind, editionKey, status: "sending", createdAt: now })
    .onConflictDoNothing();
  const send = await db
    .select({ id: sends.id, status: sends.status, createdAt: sends.createdAt })
    .from(sends)
    .where(and(eq(sends.kind, kind), eq(sends.editionKey, editionKey)))
    .get();
  if (!send) throw new Error("send row missing after insert");
  if (send.status !== "sending") return { sendId: send.id, queued: 0 };
  const written = await db
    .select({ n: sql<number>`count(*)` })
    .from(deliveries)
    .where(eq(deliveries.sendId, send.id))
    .get();
  if ((written?.n ?? 0) > 0) return { sendId: send.id, queued: 0 };
  await db.run(sql`INSERT INTO deliveries (send_id, subscriber_id, status, attempts, updated_at)
    SELECT ${send.id}, id, 'queued', 0, ${now} FROM subscribers
    WHERE status = 'confirmed' AND ${getsReport(kind)} AND stopped_at IS NULL
    ON CONFLICT DO NOTHING`);
  const after = await db
    .select({ n: sql<number>`count(*)` })
    .from(deliveries)
    .where(eq(deliveries.sendId, send.id))
    .get();
  return { sendId: send.id, queued: after?.n ?? 0 };
}

export async function queueMonthly(
  database: Database,
  period: string,
  now: number,
): Promise<{ sendId: string; queued: number }> {
  const db = drizzleOver(database);
  await db
    .insert(monthlySends)
    .values({ id: crypto.randomUUID(), period, status: "sending", createdAt: now })
    .onConflictDoNothing();
  const send = await db
    .select({ id: monthlySends.id, status: monthlySends.status })
    .from(monthlySends)
    .where(eq(monthlySends.period, period))
    .get();
  if (!send) throw new Error("monthly send row missing after insert");
  if (send.status !== "sending") return { sendId: send.id, queued: 0 };
  const count = async () =>
    (
      await db
        .select({ n: sql<number>`count(*)` })
        .from(deliveries)
        .where(eq(deliveries.sendId, send.id))
        .get()
    )?.n ?? 0;
  if ((await count()) > 0) return { sendId: send.id, queued: 0 };
  await db.run(sql`INSERT INTO deliveries (send_id, subscriber_id, status, attempts, updated_at)
    SELECT ${send.id}, id, 'queued', 0, ${now} FROM subscribers
    WHERE status = 'confirmed' AND monthly = 1 AND stopped_at IS NULL
    ON CONFLICT DO NOTHING`);
  return { sendId: send.id, queued: await count() };
}

export async function monthlyDecided(database: Database, period: string): Promise<boolean> {
  const db = drizzleOver(database);
  const row = await db
    .select({ id: monthlySends.id })
    .from(monthlySends)
    .where(eq(monthlySends.period, period))
    .get();
  return row !== undefined;
}

export async function holdEmptyMonth(
  database: Database,
  period: string,
  now: number,
): Promise<void> {
  const db = drizzleOver(database);
  await db
    .insert(monthlySends)
    .values({
      id: crypto.randomUUID(),
      period,
      status: "held",
      createdBy: "pipeline",
      createdAt: now,
    })
    .onConflictDoNothing();
}

export async function editionDecided(
  database: Database,
  kind: EditionKind,
  editionKey: string,
): Promise<boolean> {
  const db = drizzleOver(database);
  const row = await db
    .select({ id: sends.id })
    .from(sends)
    .where(and(eq(sends.kind, kind), eq(sends.editionKey, editionKey)))
    .get();
  return row !== undefined;
}

export async function holdEmptyEdition(
  database: Database,
  kind: EditionKind,
  editionKey: string,
  now: number,
): Promise<void> {
  const db = drizzleOver(database);
  await db
    .insert(sends)
    .values({
      id: crypto.randomUUID(),
      kind,
      editionKey,
      status: "held",
      createdBy: "pipeline",
      createdAt: now,
    })
    .onConflictDoNothing();
}

export async function drain(
  database: Database,
  deps: {
    transport: () => MailTransport;
    render: RenderMail;
    from: { email: string; name: string };
    settings: QueueSettings;
    now: () => number;
  },
): Promise<DrainResult> {
  const db = drizzleOver(database);
  const { settings } = deps;
  const result: DrainResult = { sent: 0, bounced: 0, failed: 0, stopped: 0 };
  const leaseEnds = deps.now() - (settings.mailSendingLeaseMinutes ?? 15) * 60_000;
  const pending = () =>
    or(
      eq(deliveries.status, "queued"),
      and(
        eq(deliveries.status, "failed"),
        lt(deliveries.attempts, settings.mailMaxAttempts),
        sql`NOT (coalesce(${deliveries.error}, '') = ${SENDING} AND ${deliveries.updatedAt} > ${leaseEnds})`,
      ),
    );
  const editions = await db
    .select({
      sendId: deliveries.sendId,
      subscriberId: deliveries.subscriberId,
      attempts: deliveries.attempts,
      kind: sends.kind,
      editionKey: sends.editionKey,
      content: sends.content,
      createdAt: sends.createdAt,
    })
    .from(deliveries)
    .innerJoin(sends, eq(sends.id, deliveries.sendId))
    .where(and(eq(sends.status, "sending"), pending()))
    .all();
  const months = await db
    .select({
      sendId: deliveries.sendId,
      subscriberId: deliveries.subscriberId,
      attempts: deliveries.attempts,
      editionKey: monthlySends.period,
      createdAt: monthlySends.createdAt,
    })
    .from(deliveries)
    .innerJoin(monthlySends, eq(monthlySends.id, deliveries.sendId))
    .where(and(eq(monthlySends.status, "sending"), pending()))
    .all();
  const alerts = await db
    .select({
      sendId: deliveries.sendId,
      subscriberId: deliveries.subscriberId,
      attempts: deliveries.attempts,
      createdAt: alertSends.createdAt,
    })
    .from(deliveries)
    .innerJoin(alertSends, eq(alertSends.id, deliveries.sendId))
    .where(and(eq(alertSends.status, "sending"), pending()))
    .all();
  const due = [
    ...editions,
    ...months.map((m) => ({ ...m, kind: "monthly", content: null as string | null })),
    ...alerts.map((a) => ({
      ...a,
      kind: "alert",
      editionKey: null as string | null,
      content: null as string | null,
    })),
  ].sort(
    (a, b) =>
      a.createdAt - b.createdAt ||
      (a.subscriberId < b.subscriberId ? -1 : a.subscriberId > b.subscriberId ? 1 : 0),
  );

  const settle = async (
    d: (typeof due)[number],
    status: "sent" | "bounced" | "failed",
    attempts: number,
    error: string | null,
  ) => {
    await db
      .update(deliveries)
      .set({ status, attempts, error, updatedAt: deps.now() })
      .where(and(eq(deliveries.sendId, d.sendId), eq(deliveries.subscriberId, d.subscriberId)));
  };

  for (let i = 0; i < due.length; i += settings.mailBatchSize) {
    const batch = due.slice(i, i + settings.mailBatchSize);
    const readers = new Map(
      (
        await db
          .select()
          .from(subscribers)
          .where(
            inArray(
              subscribers.id,
              batch.map((d) => d.subscriberId),
            ),
          )
          .all()
      ).map((r) => [r.id, r]),
    );
    const reached = new Set(
      (
        await db
          .selectDistinct({ id: deliveries.subscriberId })
          .from(deliveries)
          .where(
            and(
              inArray(
                deliveries.subscriberId,
                batch.map((d) => d.subscriberId),
              ),
              inArray(deliveries.status, ["sent", "delivered"]),
            ),
          )
          .all()
      ).map((r) => r.id),
    );
    const transport = deps.transport();
    try {
      for (const d of batch) {
        const reader = readers.get(d.subscriberId);
        if (!reader || reader.status !== "confirmed" || reader.stoppedAt !== null) {
          await settle(d, "failed", settings.mailMaxAttempts, "no longer subscribed");
          result.failed += 1;
          continue;
        }
        const claim = await database.run(
          `UPDATE deliveries SET attempts = attempts + 1, status = 'failed', error = ?, updated_at = ?
           WHERE send_id = ? AND subscriber_id = ? AND attempts = ?
           AND (status = 'queued' OR (status = 'failed' AND attempts < ?
             AND NOT (coalesce(error, '') = ? AND updated_at > ?)))`,
          SENDING,
          deps.now(),
          d.sendId,
          d.subscriberId,
          d.attempts,
          settings.mailMaxAttempts,
          SENDING,
          leaseEnds,
        );
        if (claim.changes === 0) continue;
        let outcome: MailOutcome;
        try {
          const message = await deps.render(
            {
              id: reader.id,
              email: reader.email,
              lang: readerLanguage(reader),
              edition: reader.edition,
              tokenKey: reader.tokenKey,
              addedVia: reader.addedVia,
              addedBy: reader.addedBy,
              first: !reached.has(reader.id),
            },
            { id: d.sendId, kind: d.kind, editionKey: d.editionKey, content: d.content },
          );
          outcome = await transport.send({ ...message, from: deps.from, to: reader.email });
        } catch {
          outcome = { kind: "retry", error: "render failed" };
        }
        const attempts = d.attempts + 1;
        if (outcome.kind === "sent") {
          await settle(d, "sent", attempts, null);
          reached.add(reader.id);
          if (reader.bouncesInARow !== 0) {
            await db
              .update(subscribers)
              .set({ bouncesInARow: 0 })
              .where(eq(subscribers.id, reader.id));
            reader.bouncesInARow = 0;
          }
          result.sent += 1;
        } else if (outcome.kind === "bounced") {
          await settle(d, "bounced", attempts, outcome.error);
          const bounces = reader.bouncesInARow + 1;
          const stop = bounces >= settings.mailBouncesToStop;
          await db
            .update(subscribers)
            .set({ bouncesInARow: bounces, ...(stop ? { stoppedAt: deps.now() } : {}) })
            .where(eq(subscribers.id, reader.id));
          reader.bouncesInARow = bounces;
          if (stop) reader.stoppedAt = deps.now();
          result.bounced += 1;
          if (stop) result.stopped += 1;
        } else {
          await settle(d, "failed", attempts, outcome.error);
          result.failed += 1;
        }
      }
    } finally {
      await transport.close();
    }
  }

  const left = async (sendId: string) =>
    (
      await db
        .select({ n: sql<number>`count(*)` })
        .from(deliveries)
        .where(
          and(
            eq(deliveries.sendId, sendId),
            or(
              eq(deliveries.status, "queued"),
              and(
                eq(deliveries.status, "failed"),
                lt(deliveries.attempts, settings.mailMaxAttempts),
              ),
            ),
          ),
        )
        .get()
    )?.n ?? 0;
  for (const send of await db
    .select({ id: sends.id })
    .from(sends)
    .where(eq(sends.status, "sending"))
    .all()) {
    if ((await left(send.id)) === 0) {
      await db.update(sends).set({ status: "sent" }).where(eq(sends.id, send.id));
    }
  }
  for (const send of await db
    .select({ id: alertSends.id })
    .from(alertSends)
    .where(eq(alertSends.status, "sending"))
    .all()) {
    if ((await left(send.id)) === 0) {
      await db.update(alertSends).set({ status: "sent" }).where(eq(alertSends.id, send.id));
    }
  }
  for (const send of await db
    .select({ id: monthlySends.id })
    .from(monthlySends)
    .where(eq(monthlySends.status, "sending"))
    .all()) {
    if ((await left(send.id)) === 0) {
      await db.update(monthlySends).set({ status: "sent" }).where(eq(monthlySends.id, send.id));
    }
  }
  return result;
}
