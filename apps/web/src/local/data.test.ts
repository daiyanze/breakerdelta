import { describe, expect, test } from "bun:test";
import type { ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { createSite } from "../core/site.ts";

// The data page (owner, 2026-12-27 and 12-28), as the site serves it. The
// site core cannot import fixtures (check-deps), so it is checked here.

const get = (q: ReadQueries, path: string) =>
  createSite(() => q).fetch(new Request(`http://x${path}`));

async function page(q: ReadQueries, path: string): Promise<string> {
  const res = await get(q, path);
  expect({ path, status: res.status }).toEqual({ path, status: 200 });
  return res.text();
}

const busy = () => createFixtureReadQueries("busy");

/** The props the desk's island is given. */
function deskProps(html: string): {
  rows: { slug: string; href: string; peak: number; day: string; category: string | null }[];
  words: { locale: string; rows: string };
  count: string;
} {
  const raw = /<bd-island name="DataDesk" props="([^"]*)"/.exec(html)?.[1];
  if (raw === undefined) throw new Error("no DataDesk island");
  return JSON.parse(raw.replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
}

describe("the data page", () => {
  test("one h1, dicra's sheet and theme, and the desk with the month's waves, tallest first", async () => {
    const html = await page(busy(), "/data");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<h1 class="PageHero-title">The data desk.</h1>');
    expect(html).toContain('data-ui="newspaper"');
    expect(html).toContain('<link rel="stylesheet" href="/client/dicra.css"/>');
    const { rows } = deskProps(html);
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.map((r) => r.peak)).toEqual(rows.map((r) => r.peak).sort((a, b) => b - a));
    expect(new Set(rows.map((r) => r.slug)).size).toBe(rows.length);
    for (const row of rows) {
      expect(row.href).toBe(`/topic/${row.slug}`);
      expect(row.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  test("the navigation marks Data, and the sources are listed under the desk", async () => {
    const html = await page(busy(), "/data");
    expect(html).toContain(
      '<a class="LandingNameplate-link" href="/data" aria-current="page">Data</a>',
    );
    const desk = html.indexOf('name="DataDesk"');
    const sources = html.indexOf('<div id="sources">');
    expect(desk).toBeGreaterThan(-1);
    expect(sources).toBeGreaterThan(desk);
    expect(html.slice(sources)).toContain('href="/sources/hackernews"');
  });

  test("in Chinese: the links, the strings and dicra's words are the language's", async () => {
    const html = await page(busy(), "/zh-hans/data");
    expect(html).toContain('<h1 class="PageHero-title">数据版。</h1>');
    const props = deskProps(html);
    expect(props.words.locale).toBe("zh-Hans");
    // Unfilled: the island fills them as the reader narrows the rows.
    expect(props.words.rows).toBe("第 {from} 到 {to} 条，共 {of} 条");
    expect(props.count).toBe("显示 {count} 道");
    for (const row of props.rows) expect(row.href).toBe(`/zh-hans/topic/${row.slug}`);
  });

  test("a site with no wave yet: the page says so and the desk is empty", async () => {
    const html = await page(createFixtureReadQueries("fresh"), "/data");
    expect(html).toContain("No wave has been measured yet.");
    expect(deskProps(html).rows).toEqual([]);
  });

  test("the sources' old address goes to the data page for good, in its language", async () => {
    for (const [from, to] of [
      ["/sources", "/data#sources"],
      ["/ja/sources", "/ja/data#sources"],
    ] as const) {
      const res = await get(busy(), from);
      expect([from, res.status, res.headers.get("location")]).toEqual([from, 301, to]);
    }
  });
});
