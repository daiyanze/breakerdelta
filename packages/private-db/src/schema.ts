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

function values<T extends string>(options: readonly T[]): [T, ...T[]] {
  return options as [T, ...T[]];
}

function oneOf(column: string, options: readonly string[]) {
  return sql.raw(`${column} IN (${options.map((o) => `'${o}'`).join(", ")})`);
}

export const STORED_LANGUAGES = ["en", "zh", "ja"] as const;
export type StoredLanguage = (typeof STORED_LANGUAGES)[number];
export const SCRIPTS = ["Hant"] as const;

export function storedLanguage(lang: Language): { lang: StoredLanguage; script: "Hant" | null } {
  return lang === "zh-Hant" ? { lang: "zh", script: "Hant" } : { lang, script: null };
}

export function readerLanguage(row: { lang: string; script: string | null }): Language {
  if (row.lang === "zh") return row.script === "Hant" ? "zh-Hant" : "zh";
  return row.lang === "ja" ? "ja" : "en";
}

export const EDITIONS = ["morning", "weekly"] as const;
export const SUBSCRIBER_STATUSES = ["pending", "confirmed", "unsubscribed"] as const;
export const ADDED_VIA = ["form", "desk"] as const;
export const SEND_STATUSES = ["sending", "sent", "held"] as const;
export const DELIVERY_STATUSES = ["queued", "sent", "delivered", "failed", "bounced"] as const;

export const subscribers = sqliteTable(
  "subscribers",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    lang: text("lang", { enum: values(STORED_LANGUAGES) }).notNull(),
    script: text("script", { enum: values(SCRIPTS) }),
    edition: text("edition", { enum: values(EDITIONS) }).notNull(),
    daily: integer("daily"),
    weekly: integer("weekly"),
    monthly: integer("monthly"),
    status: text("status", { enum: values(SUBSCRIBER_STATUSES) })
      .notNull()
      .default("pending"),
    addedVia: text("added_via", { enum: values(ADDED_VIA) }).notNull(),
    addedBy: text("added_by"),
    addedAt: integer("added_at").notNull(),
    confirmedAt: integer("confirmed_at"),
    unsubscribedAt: integer("unsubscribed_at"),
    bouncesInARow: integer("bounces_in_a_row").notNull().default(0),
    stoppedAt: integer("stopped_at"),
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

export const sends = sqliteTable(
  "sends",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: values(MailKindSchema.options) }).notNull(),
    editionKey: text("edition_key"),
    subject: text("subject"),
    status: text("status", { enum: values(SEND_STATUSES) })
      .notNull()
      .default("sending"),
    createdBy: text("created_by"),
    createdAt: integer("created_at").notNull(),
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

export const monthlySends = sqliteTable(
  "monthly_sends",
  {
    id: text("id").primaryKey(),
    period: text("period").notNull().unique(),
    status: text("status", { enum: values(SEND_STATUSES) })
      .notNull()
      .default("sending"),
    createdBy: text("created_by"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [check("monthly_sends_status", oneOf("status", SEND_STATUSES))],
);

export const FOLLOW_KINDS = ["category", "topic"] as const;
export const ALERT_TRIGGERS = ["category", "rising", "corrected", "withdrawn"] as const;

export const follows = sqliteTable(
  "follows",
  {
    subscriberId: text("subscriber_id").notNull(),
    kind: text("kind", { enum: values(FOLLOW_KINDS) }).notNull(),
    target: text("target").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.subscriberId, t.kind, t.target] }),
    index("follows_target").on(t.kind, t.target),
    check("follows_kind", oneOf("kind", FOLLOW_KINDS)),
  ],
);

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

export const alertItems = sqliteTable(
  "alert_items",
  {
    subscriberId: text("subscriber_id").notNull(),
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

export const alertProgress = sqliteTable("alert_progress", {
  name: text("name").primaryKey(),
  lastEventId: integer("last_event_id").notNull(),
});

export const deliveries = sqliteTable(
  "deliveries",
  {
    sendId: text("send_id").notNull(),
    subscriberId: text("subscriber_id").notNull(),
    status: text("status", { enum: values(DELIVERY_STATUSES) })
      .notNull()
      .default("queued"),
    attempts: integer("attempts").notNull().default(0),
    error: text("error"),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.sendId, t.subscriberId] }),
    index("deliveries_subscriber").on(t.subscriberId),
    check("deliveries_status", oneOf("status", DELIVERY_STATUSES)),
  ],
);

export const alertMails = sqliteTable("alert_mails", {
  key: text("key").primaryKey(),
  kind: text("kind").notNull(),
  sentAt: integer("sent_at").notNull(),
});
