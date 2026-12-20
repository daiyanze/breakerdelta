/**
 * Private database schema (bd-private): the mailing list and what was sent
 * to it (ADR 0012, #18). Subscriber addresses live here and nowhere else.
 *
 * A separate package from `@bd/db` so content-database code cannot name
 * these tables: no rule in `scripts/check-deps.ts` lets it import
 * `@bd/private-db`. Its migrations are in `packages/private-db/migrations`;
 * `apps/pipeline/test/schema.test.ts` compares them with this file.
 * docs/schema.md describes each table. Times are epoch milliseconds.
 */

import { type Language, MailKindSchema } from "@bd/contracts";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/** A Zod enum's values in the non-empty tuple shape drizzle's `enum` takes. */
function values<T extends string>(options: readonly T[]): [T, ...T[]] {
  return options as [T, ...T[]];
}

/** `column IN ('a', 'b')`, for a CHECK that holds an enum drizzle only types. */
function oneOf(column: string, options: readonly string[]) {
  return sql.raw(`${column} IN (${options.map((o) => `'${o}'`).join(", ")})`);
}

/**
 * The languages a subscriber row stores (migration 0000's CHECK). Traditional
 * Chinese is stored as `zh` with `script` = 'Hant' (ADR 0032), so the CHECK
 * never changes: `storedLanguage` and `readerLanguage` convert.
 */
export const STORED_LANGUAGES = ["en", "zh", "ja"] as const;
export type StoredLanguage = (typeof STORED_LANGUAGES)[number];
/** The script a `zh` row is read in; null is Simplified. */
export const SCRIPTS = ["Hant"] as const;

/** A reader's language as a subscriber row stores it (ADR 0032). */
export function storedLanguage(lang: Language): { lang: StoredLanguage; script: "Hant" | null } {
  return lang === "zh-Hant" ? { lang: "zh", script: "Hant" } : { lang, script: null };
}

/** A subscriber row's language as the reader chose it; an unknown one reads as English. */
export function readerLanguage(row: { lang: string; script: string | null }): Language {
  if (row.lang === "zh") return row.script === "Hant" ? "zh-Hant" : "zh";
  return row.lang === "ja" ? "ja" : "en";
}

/** The two edition emails of ADR 0012; a subscriber now picks any reports (ADR 0040). */
export const EDITIONS = ["morning", "weekly"] as const;
export const SUBSCRIBER_STATUSES = ["pending", "confirmed", "unsubscribed"] as const;
/** The subscribe form, or an editor adding the address by hand at the desk. */
export const ADDED_VIA = ["form", "desk"] as const;
export const SEND_STATUSES = ["sending", "sent", "held"] as const;
export const DELIVERY_STATUSES = ["queued", "sent", "delivered", "failed", "bounced"] as const;

/** One address on the mailing list. */
export const subscribers = sqliteTable(
  "subscribers",
  {
    id: text("id").primaryKey(),
    /** Normalised by the code that adds it; one row per address. */
    email: text("email").notNull().unique(),
    lang: text("lang", { enum: values(STORED_LANGUAGES) }).notNull(),
    /** 'Hant' for a reader of Traditional Chinese (lang 'zh'); null otherwise (ADR 0032). */
    script: text("script", { enum: values(SCRIPTS) }),
    /**
     * The edition this row had before readers could pick several (ADR
     * 0040): what `daily` and `weekly` fall back to when they are null.
     * Still written, as the first report the reader gets.
     */
    edition: text("edition", { enum: values(EDITIONS) }).notNull(),
    /** Gets the daily email: 1 or 0; null = follows `edition` (ADR 0040). */
    daily: integer("daily"),
    /** Gets the weekly email: 1 or 0; null = follows `edition` (ADR 0040). */
    weekly: integer("weekly"),
    /** Gets the monthly email: 1 or 0; null = no (a row from before ADR 0040). */
    monthly: integer("monthly"),
    status: text("status", { enum: values(SUBSCRIBER_STATUSES) })
      .notNull()
      .default("pending"),
    addedVia: text("added_via", { enum: values(ADDED_VIA) }).notNull(),
    /** The editor who added it; set exactly when `addedVia` is "desk". */
    addedBy: text("added_by"),
    addedAt: integer("added_at").notNull(),
    confirmedAt: integer("confirmed_at"),
    unsubscribedAt: integer("unsubscribed_at"),
    /** Bounces since the last delivery that did not bounce. */
    bouncesInARow: integer("bounces_in_a_row").notNull().default(0),
    /** When sending stopped after too many bounces in a row. Null: still sending. */
    stoppedAt: integer("stopped_at"),
    /**
     * The random key the subscriber's token is signed over (#81); '' until
     * the pipeline sets it. A new key revokes this subscriber's links.
     */
    tokenKey: text("token_key").notNull().default(""),
  },
  (t) => [
    index("subscribers_list").on(t.status, t.edition),
    check("subscribers_lang", oneOf("lang", STORED_LANGUAGES)),
    check("subscribers_edition", oneOf("edition", EDITIONS)),
    check("subscribers_status", oneOf("status", SUBSCRIBER_STATUSES)),
    check("subscribers_added_via", oneOf("added_via", ADDED_VIA)),
    check("subscribers_added_by", sql`(added_via = 'desk') = (added_by IS NOT NULL)`),
    check("subscribers_bounces", sql`bounces_in_a_row >= 0`),
  ],
);

/** One email sent to the list: an edition, or a hand-written one from the desk. */
export const sends = sqliteTable(
  "sends",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: values(MailKindSchema.options) }).notNull(),
    /** The edition's day, for the two editions only; each is sent once. */
    editionKey: text("edition_key"),
    /** Hand-written emails only; an edition's subject is written when it is sent. */
    subject: text("subject"),
    status: text("status", { enum: values(SEND_STATUSES) })
      .notNull()
      .default("sending"),
    /** The editor, for a hand-written email or a held edition. */
    createdBy: text("created_by"),
    createdAt: integer("created_at").notNull(),
    /**
     * A hand-written email's words (#156): its template, subject and each
     * language's fields, as JSON. Null for the editions. Never an address.
     */
    content: text("content"),
  },
  (t) => [
    uniqueIndex("sends_edition").on(t.kind, t.editionKey).where(sql`edition_key IS NOT NULL`),
    index("sends_created").on(t.createdAt),
    check("sends_kind", oneOf("kind", MailKindSchema.options)),
    check("sends_status", oneOf("status", SEND_STATUSES)),
    check("sends_edition_key", sql`(${oneOf("kind", EDITIONS)}) = (edition_key IS NOT NULL)`),
  ],
);

/**
 * The monthly edition's sends (ADR 0040), one per month: a table of their
 * own, so `sends` keeps its CHECKs. Its deliveries are `deliveries` rows
 * whose `send_id` is this table's `id`.
 */
export const monthlySends = sqliteTable(
  "monthly_sends",
  {
    id: text("id").primaryKey(),
    /** The month, "2026-11"; each is sent once. */
    period: text("period").notNull().unique(),
    status: text("status", { enum: values(SEND_STATUSES) })
      .notNull()
      .default("sending"),
    /** The editor who held it; "pipeline" for a month with no wave. */
    createdBy: text("created_by"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [check("monthly_sends_status", oneOf("status", SEND_STATUSES))],
);

/** What a reader follows for alerts (ADR 0041): a category, or one wave by topic id. */
export const FOLLOW_KINDS = ["category", "topic"] as const;
/** Why a reader is told of an event (ADR 0041). */
export const ALERT_TRIGGERS = ["category", "rising", "corrected", "withdrawn"] as const;

export const follows = sqliteTable(
  "follows",
  {
    subscriberId: text("subscriber_id").notNull(),
    kind: text("kind", { enum: values(FOLLOW_KINDS) }).notNull(),
    /** A category key, or a topic's id. */
    target: text("target").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.subscriberId, t.kind, t.target] }),
    index("follows_target").on(t.kind, t.target),
    check("follows_kind", oneOf("kind", FOLLOW_KINDS)),
  ],
);

/** One alert email to the list, per run with alerts (ADR 0041); deliveries are `deliveries` rows. */
export const alertSends = sqliteTable(
  "alert_sends",
  {
    id: text("id").primaryKey(),
    status: text("status", { enum: values(SEND_STATUSES) })
      .notNull()
      .default("sending"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [check("alert_sends_status", oneOf("status", SEND_STATUSES))],
);

/** One content event a reader is told of, once; `sendId` null while it waits. */
export const alertItems = sqliteTable(
  "alert_items",
  {
    subscriberId: text("subscriber_id").notNull(),
    /** The content database's `events.id`. */
    eventId: integer("event_id").notNull(),
    trigger: text("trigger", { enum: values(ALERT_TRIGGERS) }).notNull(),
    topicId: text("topic_id").notNull(),
    sendId: text("send_id"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.subscriberId, t.eventId] }),
    index("alert_items_send").on(t.sendId),
    check("alert_items_trigger", oneOf("trigger", ALERT_TRIGGERS)),
  ],
);

/** How far the alert step has read the content database's `events`. */
export const alertProgress = sqliteTable("alert_progress", {
  name: text("name").primaryKey(),
  lastEventId: integer("last_event_id").notNull(),
});

/**
 * One send to one subscriber. The key: the same send never reaches a person
 * twice. `sendId` is a `sends` id, a `monthly_sends` id (ADR 0040) or an
 * `alert_sends` id (ADR 0041).
 */
export const deliveries = sqliteTable(
  "deliveries",
  {
    sendId: text("send_id").notNull(),
    subscriberId: text("subscriber_id").notNull(),
    status: text("status", { enum: values(DELIVERY_STATUSES) })
      .notNull()
      .default("queued"),
    attempts: integer("attempts").notNull().default(0),
    /** The transport's short error. Never the address. */
    error: text("error"),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.sendId, t.subscriberId] }),
    index("deliveries_subscriber").on(t.subscriberId),
    check("deliveries_status", oneOf("status", DELIVERY_STATUSES)),
  ],
);

/** An alert mailed to the owner (#84): each alert is mailed once. No address. */
export const alertMails = sqliteTable("alert_mails", {
  key: text("key").primaryKey(),
  kind: text("kind").notNull(),
  sentAt: integer("sent_at").notNull(),
});
