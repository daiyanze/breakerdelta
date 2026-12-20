/** The news image backfill (ADR 0031): `backfillImages` and the `/__images` route. */
import { describe, expect, test } from "bun:test";
import { slotStart } from "@bd/core";
import { drizzleOver } from "@bd/db";
import { createPipeline, pipelineConfig } from "../src/core/app.ts";
import { backfillImages } from "../src/core/image-backfill.ts";
import { changeSettings } from "../src/core/settings.ts";
import { memoryBlobs, migratedDatabase, NOW, SLOT } from "./helpers.ts";

/**
 * Hand-written pages on a reserved host, no fetched text (invariant 6):
 * `/og/...` offers an image, `/refuse/...` refuses previews, `/gone/...`
 * is a 404, anything else has no image.
 */
function pages() {
  const log: { url: string; method: string }[] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    const method = init?.method ?? "GET";
    log.push({ url, method });
    if (method === "HEAD") {
      return new Response(null, { headers: { "content-type": "image/jpeg" } });
    }
    const path = new URL(url).pathname;
    if (path.startsWith("/gone/")) return new Response("not here", { status: 404 });
    const head = path.startsWith("/og/")
      ? `<meta property="og:image" content="/img${path}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`
      : path.startsWith("/refuse/")
        ? '<meta name="robots" content="noimageindex"><meta property="og:image" content="/img/no.jpg">'
        : "";
    return new Response(`<html><head>${head}</head><body><p>Invented text.</p></body></html>`, {
      headers: { "content-type": "text/html" },
    });
  }) as typeof fetch;
  const got = () => log.filter((c) => c.method === "GET").map((c) => new URL(c.url).pathname);
  return { fetch: f, log, got };
}

function setup() {
  const { db, sqlite } = migratedDatabase();
  const orm = drizzleOver(db);
  let n = 0;
  /** A wave at `rank` in `slot`, one echo per path, in groups g0, g1, ... (or `groups`). */
  const wave = (id: string, rank: number, paths: string[], groups?: string[], slot = SLOT) => {
    sqlite.run(
      `INSERT OR IGNORE INTO topics (id, slug, name, state, created_at, formed_at)
       VALUES (?1, ?1, ?2, 'up', 0, ?3)`,
      [id, `Topic ${id}`, slotStart(SLOT)],
    );
    sqlite.run(
      `INSERT INTO wave_points (slot, topic_id, state, height, rank, source_count, echo_count)
       VALUES (?1, ?2, 'up', 10, ?3, 3, ?4)`,
      [slot, id, rank, paths.length],
    );
    paths.forEach((path, i) => {
      n++;
      sqlite.run(
        `INSERT INTO echoes (id, url, group_id, title, excerpt, first_seen_at, first_slot, topic_id)
         VALUES (?1, ?2, ?3, 'A headline', 'An excerpt', ?4, ?5, ?6)`,
        [`e${n}`, `https://x.test${path}`, groups?.[i] ?? `g${i}`, slotStart(SLOT) + n, SLOT, id],
      );
    });
  };
  const images = () =>
    sqlite
      .query(
        "SELECT id, image_url, image_width, image_height FROM echoes WHERE image_url IS NOT NULL ORDER BY id",
      )
      .all() as Record<string, unknown>[];
  const on = (more: Record<string, unknown> = {}) =>
    changeSettings(orm, NOW, { newsImages: true, ...more });
  return { db, sqlite, orm, wave, images, on };
}

describe("backfillImages", () => {
  test("off: nothing is fetched and nothing is written", async () => {
    const t = setup();
    const web = pages();
    t.wave("a", 1, ["/og/1"]);
    const out = await backfillImages(t.orm, { fetch: web.fetch, now: NOW });
    expect(out).toMatchObject({ off: true, pages: 0 });
    expect(web.log).toEqual([]);
    expect(t.images()).toEqual([]);
  });

  test("no run yet: an empty answer", async () => {
    const t = setup();
    await t.on();
    const out = await backfillImages(t.orm, { fetch: pages().fetch, now: NOW });
    expect(out).toMatchObject({ slot: null, waves: 0, next: null, pages: 0 });
  });

  test("fills the waves with no image, in rank order, and passes the others over", async () => {
    const t = setup();
    const web = pages();
    await t.on();
    t.wave("second", 2, ["/plain/1", "/og/2", "/og/3"]);
    t.wave("first", 1, ["/og/4"]);
    t.wave("has", 3, ["/og/5"]);
    t.sqlite.run("UPDATE echoes SET image_url = 'https://x.test/feed.jpg' WHERE url LIKE '%/og/5'");
    t.wave("none", 4, ["/plain/6", "/gone/7"]);
    t.wave("refuses", 5, ["/refuse/8"]);
    t.wave("hidden", 6, ["/og/9"]);
    t.sqlite.run(
      "INSERT INTO image_hides (topic_id, hidden, editor, at) VALUES ('hidden', 1, 'desk', 1)",
    );
    // Not on the board: no rank in the latest slot.
    t.wave("flat", 7, ["/og/10"]);
    t.sqlite.run("UPDATE wave_points SET rank = NULL WHERE topic_id = 'flat'");

    const out = await backfillImages(t.orm, { fetch: web.fetch, now: NOW });
    expect(out).toEqual({
      slot: SLOT,
      waves: 6,
      from: 0,
      next: null,
      had: 1,
      hidden: 1,
      tried: 4,
      filled: 2,
      pages: 6,
      failed: 1,
      images: { kept: 2, refused: 1, failedCheck: 0 },
    });
    // The first image found ends a wave: /og/3 is never read.
    expect(web.got()).toEqual(["/og/4", "/plain/1", "/og/2", "/plain/6", "/gone/7", "/refuse/8"]);
    expect(t.images()).toEqual([
      { id: "e2", image_url: "https://x.test/img/og/2.jpg", image_width: 1200, image_height: 630 },
      { id: "e4", image_url: "https://x.test/img/og/4.jpg", image_width: 1200, image_height: 630 },
      { id: "e5", image_url: "https://x.test/feed.jpg", image_width: null, image_height: null },
    ]);
    // Counts and positions only: no address in the answer.
    expect(JSON.stringify(out)).not.toContain("x.test");

    // A second call reads only the waves that still have none.
    const again = await backfillImages(t.orm, { fetch: pages().fetch, now: NOW });
    expect(again).toMatchObject({ had: 3, tried: 2, filled: 0, pages: 3 });
  });

  test("the origin group's echoes first; an off group is never read; at most enrichPagesPerTopic", async () => {
    const t = setup();
    const web = pages();
    await t.on({ newsImagesOffGroups: ["off"], enrichPagesPerTopic: 2 });
    t.wave("a", 1, ["/plain/1", "/og/2", "/plain/3", "/og/4"], ["g0", "off", "g0", "g1"]);
    const out = await backfillImages(t.orm, { fetch: web.fetch, now: NOW });
    expect(web.got()).toEqual(["/plain/1", "/plain/3"]);
    expect(out).toMatchObject({ tried: 1, filled: 0, pages: 2 });
  });

  test("the page budget: `next` says where to go on, and `from` starts there", async () => {
    const t = setup();
    await t.on();
    t.wave("a", 1, ["/og/1"]);
    t.wave("b", 2, ["/og/2"]);
    t.wave("c", 3, ["/og/3"]);
    const first = await backfillImages(t.orm, { fetch: pages().fetch, now: NOW, limit: 2 });
    expect(first).toMatchObject({ from: 0, next: 2, filled: 2, pages: 2 });
    const second = await backfillImages(t.orm, {
      fetch: pages().fetch,
      now: NOW,
      from: 2,
      limit: 2,
    });
    expect(second).toMatchObject({ from: 2, next: null, filled: 1, pages: 1 });
    expect(t.images().length).toBe(3);
  });

  test("a limit above enrichPagesPerRun is cut to it", async () => {
    const t = setup();
    await t.on({ enrichPagesPerRun: 1 });
    t.wave("a", 1, ["/og/1"]);
    t.wave("b", 2, ["/og/2"]);
    const out = await backfillImages(t.orm, { fetch: pages().fetch, now: NOW, limit: 50 });
    expect(out).toMatchObject({ pages: 1, next: 1 });
  });

  test("only the latest slot's board is read", async () => {
    const t = setup();
    const web = pages();
    await t.on();
    t.wave("old", 1, ["/og/1"], undefined, "20261119T0400");
    t.wave("now", 1, ["/og/2"]);
    const out = await backfillImages(t.orm, { fetch: web.fetch, now: NOW });
    expect(out).toMatchObject({ slot: SLOT, waves: 1, filled: 1 });
    expect(web.got()).toEqual(["/og/2"]);
  });
});

describe("/__images", () => {
  function app() {
    const t = setup();
    const web = pages();
    const pipeline = createPipeline(
      { db: t.db, clock: { now: () => NOW }, blobs: memoryBlobs().blobs, fetch: web.fetch },
      pipelineConfig({ PROBE_TOKEN: "secret" }),
    );
    const call = (query: string, init: RequestInit = {}) =>
      pipeline.fetch(new Request(`https://bd.test/__images${query}`, { method: "POST", ...init }));
    return { ...t, web, call };
  }
  const auth = { headers: { authorization: "Bearer secret" } };

  test("does not exist without the token, or for a GET", async () => {
    const t = app();
    await t.on();
    t.wave("a", 1, ["/og/1"]);
    expect((await t.call("")).status).toBe(404);
    expect((await t.call("", { headers: { authorization: "Bearer wrong" } })).status).toBe(404);
    expect((await t.call("", { ...auth, method: "GET" })).status).toBe(404);
    expect(t.web.log).toEqual([]);
  });

  test("runs the backfill with `from` and `limit`", async () => {
    const t = app();
    await t.on();
    t.wave("a", 1, ["/og/1"]);
    t.wave("b", 2, ["/og/2"]);
    const first = await (await t.call("?limit=1", auth)).json();
    expect(first).toMatchObject({ slot: SLOT, waves: 2, from: 0, next: 1, filled: 1 });
    const second = await (await t.call("?from=1&limit=1", auth)).json();
    expect(second).toMatchObject({ from: 1, next: null, filled: 1 });
    expect(t.images().length).toBe(2);
  });
});
