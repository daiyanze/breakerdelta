import { type Language, LanguageSchema, type Settings } from "@bd/contracts";
import { drizzleOver } from "@bd/db";
import type {
  Clock,
  ConfirmResult,
  Database,
  SubscribeRequest,
  SubscribeResult,
  SubscriberView,
  SubscriptionChoice,
  SubscriptionResult,
  Subscriptions,
} from "@bd/ports";
import { follows, readerLanguage, storedLanguage, subscribers } from "@bd/private-db";
import { and, eq, isNull, notInArray, or, type SQL, sql } from "drizzle-orm";
import {
  checkConfirmToken,
  checkSubscriberToken,
  makeSubscriberToken,
  subscriberTokenId,
} from "../confirm-link.ts";

export const SUBSCRIBE_WINDOW_MS = 60 * 60 * 1000;

export type SubscribeSettings = Pick<
  Settings,
  | "subscribeLimitPerHour"
  | "subscribeMinFillSeconds"
  | "timeZone"
  | "mailSendTime"
  | "mailWeeklyDay"
  | "mailDelivery"
  | "mailFromAddress"
  | "pendingDeleteHours"
> &
  Partial<Pick<Settings, "topicCategories">>;

export interface SubscriptionsDeps {
  db: Database;
  settings: () => Promise<SubscribeSettings>;
  clock: Clock;
  secret: string;
  mailOn?: (settings: SubscribeSettings) => boolean;
  sendConfirm?: (reader: {
    id: string;
    email: string;
    lang: Language;
    tokenKey: string;
  }) => Promise<void>;
  background?: (work: Promise<void>) => void;
  limit?: SubscribeLimit;
  contentDb?: Database;
}

export interface SubscribeLimit {
  take(client: string, limit: number): boolean | Promise<boolean>;
}

export function createSubscribeLimit(now: () => number): SubscribeLimit {
  let windowStart = Number.NEGATIVE_INFINITY;
  let counts = new Map<string, number>();
  return {
    take(client, limit) {
      const t = now();
      if (t >= windowStart + SUBSCRIBE_WINDOW_MS) {
        windowStart = t - (t % SUBSCRIBE_WINDOW_MS);
        counts = new Map();
      }
      const count = (counts.get(client) ?? 0) + 1;
      counts.set(client, count);
      return count <= limit;
    },
  };
}

export interface Recipients {
  recipients(edition: "morning" | "weekly"): Promise<string[]>;
}

type Row = typeof subscribers.$inferSelect;

export function isAddress(text: string): boolean {
  return text.length <= 254 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(text);
}

export function normalise(email: string): string {
  return email.trim().toLowerCase();
}

function localTime(ms: number, timeZone: string): { hhmm: string; weekday: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
  }).formatToParts(ms);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { hhmm: `${get("hour")}:${get("minute")}`, weekday };
}

export function nextEdition(
  edition: "daily" | "weekly",
  now: number,
  settings: Pick<Settings, "timeZone" | "mailSendTime"> & Partial<Pick<Settings, "mailWeeklyDay">>,
): "today" | "tomorrow" | "weekday" {
  const { hhmm, weekday } = localTime(now, settings.timeZone);
  const before = hhmm < settings.mailSendTime;
  if (edition === "daily") return before ? "today" : "tomorrow";
  const day = settings.mailWeeklyDay ?? 1;
  if (weekday === day && before) return "today";
  if (weekday === (day + 6) % 7) return "tomorrow";
  return "weekday";
}

function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function newSubscribeSecret(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export function newTokenKey(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(16)));
}

export const REPORTS = ["daily", "weekly", "monthly"] as const;
export type Reports = Record<(typeof REPORTS)[number], boolean>;

export function rowReports(row: Pick<Row, "edition" | "daily" | "weekly" | "monthly">): Reports {
  return {
    daily: row.daily === null ? row.edition === "morning" : row.daily === 1,
    weekly: row.weekly === null ? row.edition === "weekly" : row.weekly === 1,
    monthly: row.monthly === 1,
  };
}

export function pickedReports(values: readonly string[]): Reports | null {
  const picked = {
    daily: values.includes("daily"),
    weekly: values.includes("weekly"),
    monthly: values.includes("monthly"),
  };
  return picked.daily || picked.weekly || picked.monthly ? picked : null;
}

export function reportColumns(
  reports: Reports,
): Pick<Row, "edition" | "daily" | "weekly" | "monthly"> {
  return {
    edition: reports.daily || !reports.weekly ? "morning" : "weekly",
    daily: reports.daily ? 1 : 0,
    weekly: reports.weekly ? 1 : 0,
    monthly: reports.monthly ? 1 : 0,
  };
}

const ALL_REPORTS: Reports = { daily: true, weekly: true, monthly: true };

export function getsReport(edition: "morning" | "weekly"): SQL {
  const column = edition === "morning" ? subscribers.daily : subscribers.weekly;
  return or(eq(column, 1), and(isNull(column), eq(subscribers.edition, edition))) as SQL;
}

export function createSubscriptions(deps: SubscriptionsDeps): Subscriptions & Recipients {
  const db = drizzleOver(deps.db);
  const now = () => deps.clock.now();

  const limit = deps.limit ?? createSubscribeLimit(now);

  const byId = async (id: string): Promise<Row | null> =>
    (await db.select().from(subscribers).where(eq(subscribers.id, id)).get()) ?? null;

  const keyOf = async (row: Row): Promise<string> => {
    if (row.tokenKey !== "") return row.tokenKey;
    await db
      .update(subscribers)
      .set({ tokenKey: newTokenKey() })
      .where(and(eq(subscribers.id, row.id), eq(subscribers.tokenKey, "")));
    const key = (await byId(row.id))?.tokenKey ?? "";
    if (key === "") throw new Error("subscriber key not set");
    return key;
  };

  const confirmMail = (row: Row): void => {
    const send = deps.sendConfirm;
    if (!send) return;
    const work = (async () => {
      try {
        await send({
          id: row.id,
          email: row.email,
          lang: readerLanguage(row),
          tokenKey: await keyOf(row),
        });
      } catch {
        console.warn("confirm mail: not sent; the reader can ask for a new link");
      }
    })();
    if (deps.background) deps.background(work);
  };

  const followsOf = async (id: string): Promise<SubscriberView["follows"]> => {
    const rows = await db
      .select({ kind: follows.kind, target: follows.target })
      .from(follows)
      .where(eq(follows.subscriberId, id))
      .orderBy(follows.createdAt)
      .all();
    const categories = rows.filter((r) => r.kind === "category").map((r) => r.target);
    const ids = rows.filter((r) => r.kind === "topic").map((r) => r.target);
    if (ids.length === 0 || deps.contentDb === undefined) return { categories, topics: [] };
    const slugs = new Map(
      await drizzleOver(deps.contentDb).values<[string, string]>(
        sql`SELECT id, slug FROM topics WHERE id IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`,
      ),
    );
    return {
      categories,
      topics: ids.flatMap((id) => {
        const slug = slugs.get(id);
        return slug === undefined ? [] : [{ id, slug }];
      }),
    };
  };

  const topicOf = async (slug: string): Promise<string | null> => {
    if (deps.contentDb === undefined || slug === "") return null;
    const content = drizzleOver(deps.contentDb);
    const found = await content.values<[string, string | null]>(
      sql`SELECT id, merged_into FROM topics WHERE slug = ${slug}`,
    );
    const [id, mergedInto] = found[0] ?? [null, null];
    if (id === null) return null;
    if (mergedInto === null) return id;
    const into = await content.values<[string]>(
      sql`SELECT id FROM topics WHERE id = ${mergedInto}`,
    );
    return into[0]?.[0] ?? null;
  };

  const saveFollows = async (
    id: string,
    choice: NonNullable<SubscriptionChoice["follows"]>,
    known: readonly string[],
  ) => {
    const categories = [...new Set(choice.categories)].filter((c) => known.includes(c));
    await db
      .delete(follows)
      .where(
        and(
          eq(follows.subscriberId, id),
          eq(follows.kind, "category"),
          ...(categories.length > 0 ? [notInArray(follows.target, categories)] : []),
        ),
      );
    for (const c of categories) {
      await db
        .insert(follows)
        .values({ subscriberId: id, kind: "category", target: c, createdAt: now() })
        .onConflictDoNothing();
    }
    const kept = [...new Set(choice.topics)];
    await db
      .delete(follows)
      .where(
        and(
          eq(follows.subscriberId, id),
          eq(follows.kind, "topic"),
          ...(kept.length > 0 ? [notInArray(follows.target, kept)] : []),
        ),
      );
  };

  const view = async (row: Row): Promise<SubscriberView> => {
    const s = await deps.settings();
    const reports = rowReports(row);
    const edition = reports.daily || !reports.weekly ? "daily" : "weekly";
    return {
      address: row.email,
      edition,
      reports,
      language: readerLanguage(row),
      next: nextEdition(edition, now(), s),
      time: s.mailSendTime,
      weeklyDay: s.mailWeeklyDay,
      follows: await followsOf(row.id),
      categories: s.topicCategories ?? [],
      token: await makeSubscriberToken(deps.secret, row.id, await keyOf(row)),
    };
  };

  const tokenRow = async (token: string): Promise<Row | null> => {
    const id = subscriberTokenId(token);
    const row = id === null ? null : await byId(id);
    if (row === null) return null;
    return (await checkSubscriberToken(deps.secret, token, row.tokenKey)) ? row : null;
  };

  const managed = async (token: string): Promise<Row | null> => {
    const row = await tokenRow(token);
    return row?.confirmedAt == null ? null : row;
  };

  const update = async (id: string, values: Partial<Row>): Promise<Row | null> => {
    await db.update(subscribers).set(values).where(eq(subscribers.id, id));
    return byId(id);
  };

  const answer = async (row: Row | null): Promise<SubscriptionResult> => {
    if (row === null) return { kind: "invalid" };
    const subscriber = await view(row);
    return row.status === "unsubscribed"
      ? { kind: "unsubscribed", subscriber }
      : { kind: "prefs", subscriber };
  };

  const subscribe = async (request: SubscribeRequest): Promise<SubscribeResult> => {
    const s = await deps.settings();
    if (!(deps.mailOn ?? ((x: SubscribeSettings) => x.mailDelivery !== "off"))(s)) {
      return { kind: "refused" };
    }
    if (!(await limit.take(request.client, s.subscribeLimitPerHour))) return { kind: "refused" };
    const email = normalise(request.email);
    if (!isAddress(email)) return { kind: "invalid" };
    const t = now();
    const bot =
      request.trap !== "" ||
      request.since === null ||
      request.since > t ||
      t - request.since < s.subscribeMinFillSeconds * 1000;
    if (bot) return { kind: "sent" };
    const lang = LanguageSchema.safeParse(request.lang);
    const existing = await db.select().from(subscribers).where(eq(subscribers.email, email)).get();
    if (existing === undefined) {
      await db
        .insert(subscribers)
        .values({
          id: crypto.randomUUID(),
          email,
          ...storedLanguage(lang.success ? lang.data : "en"),
          ...reportColumns(pickedReports(request.reports ?? []) ?? ALL_REPORTS),
          status: "pending",
          addedVia: "form",
          addedAt: t,
          tokenKey: newTokenKey(),
        })
        .onConflictDoNothing({ target: subscribers.email });
    } else if (existing.status === "unsubscribed") {
      await update(existing.id, { status: "pending", addedAt: t });
    }
    const row = await db.select().from(subscribers).where(eq(subscribers.email, email)).get();
    if (row?.status === "pending") confirmMail(row);
    return { kind: "sent" };
  };

  return {
    subscribe,

    async confirm(token): Promise<ConfirmResult> {
      const t = now();
      const s = await deps.settings();
      const check = await checkConfirmToken(deps.secret, token, t, s.pendingDeleteHours);
      if (!check.ok && check.reason === "invalid") return { kind: "invalid" };
      const id = check.ok ? check.subscriberId : await expiredId(deps.secret, token, t);
      const row = id === null ? null : await byId(id);
      if (row === null || row.status === "unsubscribed") return { kind: "invalid" };
      const day = nextEdition("daily", t, s) === "today" ? "today" : "tomorrow";
      let confirmed = row;
      if (row.status === "pending") {
        if (!check.ok) return { kind: "expired", token, address: row.email };
        const after = await update(row.id, { status: "confirmed", confirmedAt: t });
        if (after === null) return { kind: "invalid" };
        confirmed = after;
      } else if (!check.ok) {
        return { kind: "already", address: row.email, first: { day, time: s.mailSendTime } };
      }
      return {
        kind: "confirmed",
        subscriber: await view(confirmed),
        first: { day, time: s.mailSendTime },
      };
    },

    async confirmAgain(token) {
      const t = now();
      const { pendingDeleteHours } = await deps.settings();
      const check = await checkConfirmToken(deps.secret, token, t, pendingDeleteHours);
      const id = check.ok ? check.subscriberId : await expiredId(deps.secret, token, t);
      const row = id === null ? null : await byId(id);
      if (row === null || row.status !== "pending") return { kind: "invalid" };
      confirmMail(row);
      return { kind: "sent", address: row.email };
    },

    async weekly(token, from) {
      const row = await managed(token);
      if (row === null) return { kind: "invalid" };
      if (from === "link" && row.status !== "confirmed") return answer(row);
      const r = rowReports(row);
      return answer(
        await update(row.id, {
          status: "confirmed",
          ...reportColumns({ daily: false, weekly: true, monthly: r.monthly }),
        }),
      );
    },

    async daily(token, from) {
      const row = await managed(token);
      if (row === null) return { kind: "invalid" };
      if (from === "link" && row.status !== "confirmed") return answer(row);
      const r = rowReports(row);
      return answer(
        await update(row.id, {
          status: "confirmed",
          ...reportColumns({ daily: true, weekly: false, monthly: r.monthly }),
        }),
      );
    },

    async save(token, choice: SubscriptionChoice) {
      const row = await managed(token);
      const lang = LanguageSchema.safeParse(choice.language);
      if (row === null || !lang.success) return { kind: "invalid" };
      const picked =
        choice.reports !== undefined
          ? pickedReports(choice.reports)
          : choice.edition === "daily" || choice.edition === "weekly"
            ? {
                ...rowReports(row),
                daily: choice.edition === "daily",
                weekly: choice.edition === "weekly",
              }
            : choice.edition === "none"
              ? null
              : undefined;
      if (picked === undefined) return { kind: "invalid" };
      if (choice.follows !== undefined) {
        await saveFollows(row.id, choice.follows, (await deps.settings()).topicCategories ?? []);
      }
      if (picked === null) {
        return answer(
          await update(row.id, {
            status: "unsubscribed",
            ...storedLanguage(lang.data),
            unsubscribedAt: row.status === "unsubscribed" ? row.unsubscribedAt : now(),
          }),
        );
      }
      return answer(
        await update(row.id, {
          status: "confirmed",
          ...reportColumns(picked),
          ...storedLanguage(lang.data),
        }),
      );
    },

    async view(token) {
      return answer(await managed(token));
    },

    async follow(token, slug) {
      const row = await managed(token);
      if (row === null) return { kind: "invalid" };
      if (row.status !== "confirmed") return answer(row);
      const topicId = await topicOf(slug);
      if (topicId === null) return { kind: "invalid" };
      await db
        .insert(follows)
        .values({ subscriberId: row.id, kind: "topic", target: topicId, createdAt: now() })
        .onConflictDoNothing();
      return answer(row);
    },

    async undo(token) {
      const row = await managed(token);
      if (row === null) return { kind: "invalid" };
      if (row.status === "unsubscribed")
        return answer(await update(row.id, { status: "confirmed" }));
      const r = rowReports(row);
      return answer(
        await update(row.id, reportColumns({ ...r, daily: r.weekly, weekly: r.daily })),
      );
    },

    async unsubscribe(token) {
      const row = await tokenRow(token);
      if (row === null) return { kind: "invalid" };
      if (row.status === "unsubscribed") return answer(row);
      return answer(await update(row.id, { status: "unsubscribed", unsubscribedAt: now() }));
    },

    async recipients(edition) {
      const rows = await db
        .select({ email: subscribers.email })
        .from(subscribers)
        .where(
          and(
            eq(subscribers.status, "confirmed"),
            getsReport(edition),
            isNull(subscribers.stoppedAt),
          ),
        )
        .orderBy(subscribers.email);
      return rows.map((r) => r.email);
    },
  };
}

async function expiredId(secret: string, token: string, now: number): Promise<string | null> {
  const made = Number.parseInt(token.split(".")[1] ?? "", 36);
  if (!Number.isFinite(made) || made > now) return null;
  const check = await checkConfirmToken(secret, token, made, 1);
  return check.ok ? check.subscriberId : null;
}
