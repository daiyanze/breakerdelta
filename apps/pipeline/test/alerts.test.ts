/**
 * Wave alerts by email (ADR 0041): a followed category's new wave and a
 * followed wave's rise, correction or withdrawal become alert items once;
 * the first run starts at the newest event; a wave that went flat is
 * unfollowed; at most `alertMailsPerDay` alert emails a reader a day, the
 * rest waiting for the next day; the drain renders one email per reader.
 * In-memory databases; addresses under example.org; no network.
 */
import { Database as SQLite } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { sqliteDatabase } from "@bd/db/bun";
import type { Database } from "@bd/ports";
import { collectAlerts, dayStart, queueAlerts } from "../src/core/mail/alerts.ts";
import { drain } from "../src/core/mail/queue.ts";
import { createSubscriptions } from "../src/core/subscribe/subscriptions.ts";
import { migrate } from "../src/local/migrate.ts";
import { PRIVATE_MIGRATIONS } from "../src/local/migrations.ts";
import { migratedDatabase } from "./helpers.ts";

let priv: SQLite;
let content: SQLite;
let privDb: Database;
let contentDb: Database;
const settings = { alertMailsPerDay: 2, timeZone: "UTC" };
/** 20 December 2026, 06:00 UTC. */
const T = Date.UTC(2026, 11, 20, 6);

const reader = (id: string, status = "confirmed") =>
  priv
    .query(
      `INSERT INTO subscribers (id, email, lang, edition, status, added_via, added_at, confirmed_at, token_key)
       VALUES (?, ?, 'en', 'morning', ?, 'form', 0, 0, 'k')`,
    )
    .run(id, `${id}@example.org`, status);
const follow = (id: string, kind: string, target: string) =>
  priv
    .query("INSERT INTO follows (subscriber_id, kind, target, created_at) VALUES (?, ?, ?, 0)")
    .run(id, kind, target);
const topic = (id: string, category: string | null) =>
  content
    .query(
      "INSERT INTO topics (id, slug, name, state, created_at, formed_at, category) VALUES (?, ?, ?, 'up', 0, 0, ?)",
    )
    .run(id, `slug-${id}`, id, category);
const event = (type: string, topicId: string, slot = "20261220T0500") =>
  content
    .query("INSERT INTO events (type, topic_id, slot, at) VALUES (?, ?, ?, 0)")
    .run(type, topicId, slot);
const items = () =>
  priv
    .query<
      { subscriber_id: string; trigger: string; topic_id: string; send_id: string | null },
      []
    >(
      "SELECT subscriber_id, trigger, topic_id, send_id FROM alert_items ORDER BY subscriber_id, event_id",
    )
    .all();

beforeEach(() => {
  priv = new SQLite(":memory:");
  migrate(priv, PRIVATE_MIGRATIONS);
  content = migratedDatabase().sqlite;
  privDb = sqliteDatabase(priv);
  contentDb = sqliteDatabase(content);
});
afterEach(() => {
  priv.close();
  content.close();
});

describe("collecting alerts (ADR 0041)", () => {
  test("the first run starts at the newest event: turning alerts on does not mail the past", async () => {
    topic("old", "models");
    event("wave_formed", "old");
    reader("a");
    follow("a", "category", "models");
    expect(await collectAlerts(privDb, contentDb, T)).toEqual({ events: 0, items: 0 });
    expect(items()).toEqual([]);
  });

  test("a followed category's new wave, a followed wave's rise and correction; once each", async () => {
    await collectAlerts(privDb, contentDb, T);
    reader("a");
    reader("b");
    reader("gone", "unsubscribed");
    follow("a", "category", "models");
    follow("gone", "category", "models");
    follow("b", "topic", "w2");
    follow("a", "topic", "w2");
    topic("w1", "models");
    topic("w2", "security");
    topic("w3", "research");
    event("wave_formed", "w1");
    event("wave_formed", "w3");
    event("wave_rising", "w2");
    event("corrected", "w2");
    event("summary_updated", "w2");
    const first = await collectAlerts(privDb, contentDb, T);
    expect(first).toEqual({ events: 4, items: 5 });
    expect(items().map((i) => [i.subscriber_id, i.trigger, i.topic_id])).toEqual([
      ["a", "category", "w1"],
      ["a", "rising", "w2"],
      ["a", "corrected", "w2"],
      ["b", "rising", "w2"],
      ["b", "corrected", "w2"],
    ]);
    expect(await collectAlerts(privDb, contentDb, T)).toEqual({ events: 0, items: 0 });
  });

  test("a followed wave that went flat is unfollowed", async () => {
    await collectAlerts(privDb, contentDb, T);
    reader("a");
    follow("a", "topic", "w1");
    follow("a", "category", "models");
    topic("w1", "models");
    event("went_flat", "w1");
    await collectAlerts(privDb, contentDb, T);
    expect(priv.query("SELECT kind, target FROM follows").all()).toEqual([
      { kind: "category", target: "models" },
    ]);
  });
});

describe("queueing and sending alerts (ADR 0041)", () => {
  const pending = async (n: number) => {
    for (let i = 0; i < n; i += 1) {
      topic(`w${i}-${Math.random()}`, "models");
    }
    const ids = content
      .query<{ id: string }, []>("SELECT id FROM topics ORDER BY rowid DESC")
      .all()
      .slice(0, n);
    for (const { id } of ids) event("wave_formed", id);
    await collectAlerts(privDb, contentDb, T);
  };

  test("one send per run carries every waiting item; at most alertMailsPerDay a day", async () => {
    await collectAlerts(privDb, contentDb, T);
    reader("a");
    follow("a", "category", "models");
    await pending(2);
    const one = await queueAlerts(privDb, settings, T);
    expect(one.queued).toBe(1);
    expect(items().every((i) => i.send_id === one.sendId)).toBe(true);
    // Nothing waiting: no send.
    expect((await queueAlerts(privDb, settings, T + 1)).queued).toBe(0);
    await pending(1);
    expect((await queueAlerts(privDb, settings, T + 2)).queued).toBe(1);
    // A third that day waits for the next day.
    await pending(1);
    expect((await queueAlerts(privDb, settings, T + 3)).queued).toBe(0);
    expect(items().filter((i) => i.send_id === null)).toHaveLength(1);
    const tomorrow = Date.UTC(2026, 11, 21, 0, 30);
    expect((await queueAlerts(privDb, settings, tomorrow)).queued).toBe(1);
    expect(items().filter((i) => i.send_id === null)).toHaveLength(0);
  });

  test("the drain sends an alert as its own kind, with its send's id, and marks the send sent", async () => {
    await collectAlerts(privDb, contentDb, T);
    reader("a");
    follow("a", "category", "models");
    await pending(1);
    const { sendId } = await queueAlerts(privDb, settings, T);
    const seen: string[] = [];
    const result = await drain(privDb, {
      transport: () => ({
        name: "smtp",
        send: async () => ({ kind: "sent" }),
        close: async () => {},
      }),
      from: { email: "desk@example.org", name: "Desk" },
      settings: { mailBatchSize: 10, mailMaxAttempts: 3, mailBouncesToStop: 3 },
      now: () => T,
      render: async (_reader, send) => {
        seen.push(`${send.kind}:${send.id}`);
        return { subject: "s", html: "h", text: "t", headers: {} };
      },
    });
    expect(result.sent).toBe(1);
    expect(seen).toEqual([`alert:${sendId}`]);
    expect(priv.query("SELECT status FROM alert_sends").get()).toEqual({ status: "sent" });
  });

  test("a day starts at local midnight", () => {
    expect(dayStart(Date.UTC(2026, 11, 20, 6), "UTC")).toBe(Date.UTC(2026, 11, 20));
    // 20 December, 06:00 UTC is 15:00 in Tokyo: the day began at 15:00 UTC the day before.
    expect(dayStart(Date.UTC(2026, 11, 20, 6), "Asia/Tokyo")).toBe(Date.UTC(2026, 11, 19, 15));
    // 2027-03-14 12:00 New York, after the clocks went forward: midnight was 05:00 UTC.
    expect(dayStart(Date.UTC(2027, 2, 14, 16), "America/New_York")).toBe(Date.UTC(2027, 2, 14, 5));
  });
});

describe("following from the preferences page (ADR 0041)", () => {
  test("the page saves the ticked categories and drops the followed waves left unticked", async () => {
    reader("a");
    follow("a", "topic", "w1");
    follow("a", "topic", "w2");
    follow("a", "category", "research");
    topic("w1", "models");
    topic("w2", "models");
    const flow = createSubscriptions({
      db: privDb,
      contentDb,
      settings: async () => ({
        subscribeLimitPerHour: 5,
        subscribeMinFillSeconds: 0,
        timeZone: "UTC",
        mailSendTime: "08:00",
        mailWeeklyDay: 1,
        mailDelivery: "smtp",
        mailFromAddress: "desk@example.org",
        pendingDeleteHours: 48,
        topicCategories: ["models", "research", "security"],
      }),
      clock: { now: () => T },
      secret: "s".repeat(32),
    });
    const { makeSubscriberToken } = await import("../src/core/confirm-link.ts");
    const token = await makeSubscriberToken("s".repeat(32), "a", "k");
    const saved = await flow.save(token, {
      edition: "",
      language: "en",
      reports: ["daily"],
      follows: { categories: ["models", "security", "unknown"], topics: ["w2"] },
    });
    expect(saved.kind).toBe("prefs");
    if (saved.kind !== "prefs") return;
    expect(saved.subscriber.follows).toEqual({
      categories: ["models", "security"],
      topics: [{ id: "w2", slug: "slug-w2" }],
    });
    expect(saved.subscriber.categories).toEqual(["models", "research", "security"]);
  });
});

describe("following one wave from an email's link (ADR 0041)", () => {
  const flowOf = () =>
    createSubscriptions({
      db: privDb,
      contentDb,
      settings: async () => ({
        subscribeLimitPerHour: 5,
        subscribeMinFillSeconds: 0,
        timeZone: "UTC",
        mailSendTime: "08:00",
        mailWeeklyDay: 1,
        mailDelivery: "smtp",
        mailFromAddress: "desk@example.org",
        pendingDeleteHours: 48,
        topicCategories: ["models"],
      }),
      clock: { now: () => T },
      secret: "s".repeat(32),
    });
  const tokenOf = async (id: string) => {
    const { makeSubscriberToken } = await import("../src/core/confirm-link.ts");
    return makeSubscriberToken("s".repeat(32), id, "k");
  };
  const followed = () =>
    priv.query("SELECT subscriber_id, kind, target FROM follows ORDER BY subscriber_id").all();

  test("the button follows the wave by its slug, once; a merged slug follows the topic it went into", async () => {
    reader("a");
    topic("w1", "models");
    topic("w2", "models");
    topic("old", "models");
    content.query("UPDATE topics SET merged_into = 'w2' WHERE id = 'old'").run();
    const flow = flowOf();
    const token = await tokenOf("a");
    const once = await flow.follow(token, "slug-w1");
    expect(once.kind).toBe("prefs");
    if (once.kind !== "prefs") return;
    expect(once.subscriber.follows.topics).toEqual([{ id: "w1", slug: "slug-w1" }]);
    await flow.follow(token, "slug-w1");
    await flow.follow(token, "slug-old");
    expect(followed()).toEqual([
      { subscriber_id: "a", kind: "topic", target: "w1" },
      { subscriber_id: "a", kind: "topic", target: "w2" },
    ]);
  });

  test("an unknown slug or token changes nothing; an unsubscribed reader is shown so, nothing added", async () => {
    reader("a");
    reader("gone", "unsubscribed");
    topic("w1", "models");
    const flow = flowOf();
    expect(await flow.follow(await tokenOf("a"), "slug-nope")).toEqual({ kind: "invalid" });
    expect(await flow.follow("not-a-token", "slug-w1")).toEqual({ kind: "invalid" });
    expect((await flow.follow(await tokenOf("gone"), "slug-w1")).kind).toBe("unsubscribed");
    expect(followed()).toEqual([]);
  });

  test("view shows the page and changes nothing", async () => {
    reader("a");
    follow("a", "category", "models");
    const flow = flowOf();
    const seen = await flow.view(await tokenOf("a"));
    expect(seen.kind).toBe("prefs");
    if (seen.kind !== "prefs") return;
    expect(seen.subscriber.follows.categories).toEqual(["models"]);
    expect(await flow.view("not-a-token")).toEqual({ kind: "invalid" });
    expect(followed()).toEqual([{ subscriber_id: "a", kind: "category", target: "models" }]);
  });
});
