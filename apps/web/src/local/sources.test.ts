import { describe, expect, test } from "bun:test";
import type { ReadQueries, SourceGroup } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { createSite } from "../core/site.ts";

// The sources page and a group's page (issue 136), as the site serves them.
// The site core cannot import fixtures (check-deps), so they are checked here.

async function get(q: ReadQueries, path: string): Promise<Response> {
  return createSite(() => q).fetch(new Request(`http://x${path}`));
}

async function page(q: ReadQueries, path: string): Promise<string> {
  const res = await get(q, path);
  expect({ path, status: res.status }).toEqual({ path, status: 200 });
  const html = await res.text();
  return html.slice(html.indexOf("<main"), html.indexOf("</main>"));
}

const busy = () => createFixtureReadQueries("busy");

/** The rows' statuses in page order: [text, problem]. */
const statuses = (html: string) =>
  [...html.matchAll(/<p class="SourceRow-status"( data-problem)?>([^<]*)<\/p>/g)].map((m) => [
    m[2],
    m[1] !== undefined,
  ]);

describe("the sources page, issue 136", () => {
  test("two groups, first-hand then relaying, each with its own rows (boards 15 and 16)", async () => {
    const html = await page(busy(), "/data");
    expect(html).toContain('<h2 class="PageHero-title">Where we listen.</h2>');
    const started = html.indexOf('id="band-started"');
    const spread = html.indexOf('id="band-spread"');
    expect(started).toBeGreaterThan(-1);
    expect(spread).toBeGreaterThan(started);
    const firstHand = html.slice(started, spread);
    expect(firstHand.match(/<li class="SourceList-item">/g)?.length).toBeGreaterThan(0);
    expect(html.slice(spread)).toContain('<li class="SourceList-item">');
    expect(html).not.toContain('href="/sources/');
    expect(html.match(/<li class="SourceList-item">/g)).toHaveLength(8);
  });

  test("the header says how many groups reported at the last scan, in the site's time", async () => {
    const html = await page(busy(), "/data");
    expect(html).toContain(
      '<p class="PageHero-text">6 of 8 source groups reported at 14:00. A group counts as a single source',
    );
  });

  test("every status is words, and a problem says since when (README)", async () => {
    expect(statuses(await page(busy(), "/data"))).toEqual([
      ["Healthy", false],
      ["Healthy", false],
      ["Healthy", false],
      ["Slow since 14:00", true],
      ["Healthy", false],
      ["Failing since 11:00", true],
      ["Healthy", false],
      ["Healthy", false],
    ]);
  });

  test("a problem that began on an earlier day gives its date; paused and not scanned are not problems", async () => {
    const q = busy();
    const list = await q.sources();
    const at = (i: number, status: SourceGroup["status"]) =>
      list.groups.map((g, k) => (k === i ? { ...g, status } : g));
    const groups = at(5, {
      state: "failing",
      since: "2026-11-18T23:00:00+09:00",
      lastScanAt: "2026-11-18T22:00:00+09:00",
    });
    groups[6] = {
      ...(groups[6] as SourceGroup),
      status: { ...(groups[6] as SourceGroup).status, state: "off" },
    };
    groups[7] = {
      ...(groups[7] as SourceGroup),
      status: { ...(groups[7] as SourceGroup).status, state: "not_scanned" },
    };
    const html = await page({ ...q, sources: async () => ({ ...list, groups }) }, "/data");
    expect(statuses(html).slice(5)).toEqual([
      ["Failing since Nov 18, 23:00", true],
      ["Paused", false],
      ["Not scanned yet", false],
    ]);
  });

  test("each bar has its number beside it, against the most in its own group", async () => {
    const html = await page(busy(), "/data");
    const rows = [
      ...html.matchAll(
        /class="SourceRow-value" width="(\d+)" height="1"><\/rect><\/svg><span class="SourceRow-number">([^<]*)<\/span>/g,
      ),
    ].map((m) => [m[1], m[2]]);
    // First-hand: 456, 252, 108, 204 echoes (most 456); relaying: 624, 276, 528, 120 (most 624).
    expect(rows).toEqual([
      ["100", "456 echoes"],
      ["55", "252 echoes"],
      ["24", "108 echoes"],
      ["45", "204 echoes"],
      ["100", "624 echoes"],
      ["44", "276 echoes"],
      ["85", "528 echoes"],
      ["19", "120 echoes"],
    ]);
  });

  test("a fresh install: none scanned, every bar empty, and it says so", async () => {
    const html = await page(createFixtureReadQueries("fresh"), "/data");
    expect(html).toContain("8 source groups are set up and none has been scanned yet.");
    expect(statuses(html).every(([text, problem]) => text === "Not scanned yet" && !problem)).toBe(
      true,
    );
    expect(html).not.toMatch(/class="SourceRow-value" width="[1-9]/);
  });

  test("in Japanese, the strings are the language's", async () => {
    const html = await page(busy(), "/ja/data");
    expect(html).toContain("どこに耳を澄ませているか。");
    expect(html).toContain("11:00 から失敗");
  });
});

describe("a source group's old address (owner, 2026-12-29)", () => {
  test("goes to the sources on the data page for good, whatever the group", async () => {
    const site = createSite(() => busy());
    for (const [path, to] of [
      ["/sources/hackernews", "/data#sources"],
      ["/ja/sources/no-such-group", "/ja/data#sources"],
    ]) {
      const res = await site.fetch(new Request(`http://x${path}`));
      expect([path, res.status, res.headers.get("location")]).toEqual([path, 301, to]);
    }
  });
});
