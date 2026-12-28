import { describe, expect, test } from "bun:test";
import type { RankRow, ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { byCategory, categoryName } from "../core/pages/categories.ts";
import { createSite } from "../core/site.ts";
import { translator } from "../core/strings/index.ts";

// The edition's waves by category, and each category's page, as the site
// serves them. The site core cannot import fixtures (check-deps), so it
// is checked here.

const busy = createFixtureReadQueries("busy");

async function page(q: ReadQueries, path = "/"): Promise<string> {
  const res = await createSite(() => q).fetch(new Request(`http://x${path}`));
  expect({ path, status: res.status }).toEqual({ path, status: 200 });
  return res.text();
}

/** The busy set with its ranking changed. */
async function ranked(change: (row: RankRow, i: number) => RankRow): Promise<ReadQueries> {
  const plain = await busy.edition();
  if (plain === null) throw new Error("busy has an edition");
  return { ...busy, edition: async () => ({ ...plain, ranking: plain.ranking.map(change) }) };
}

describe("the edition's waves by category", () => {
  test("a wave is in its own category's group, in the ranking's order; one with no category is in none", async () => {
    const edition = await busy.edition();
    if (edition === null) throw new Error("busy has an edition");
    const groups = byCategory(edition.ranking);
    const none = edition.ranking.filter((r) => r.category === null);
    expect(none.map((r) => r.slug)).toEqual(["robotaxi-permit-expands"]);
    expect([...groups.values()].flat()).toHaveLength(edition.ranking.length - none.length);
    for (const [key, rows] of groups) {
      expect(rows.every((r) => r.category === key)).toBe(true);
      expect(rows.map((r) => r.rank)).toEqual(rows.map((r) => r.rank).sort((a, b) => a - b));
    }
    // Categories by their tallest wave.
    const firsts = [...groups.values()].map((rows) => rows[0]?.rank ?? 0);
    expect(firsts).toEqual([...firsts].sort((a, b) => a - b));
  });

  test("a launch's line shows under its title in the band, in the page's language (ADR 0045)", async () => {
    const zh = await page(busy, "/zh-hans/");
    expect(zh).toContain(
      '<p class="FrontBlocks-note" lang="zh">把同一个提示词并排交给几个模型运行的笔记本，可免费试用。</p>',
    );
    const ja = await page(busy, "/ja/");
    expect(ja).toContain("一つのプロンプトを複数のモデルで並べて実行するノート");
    expect(ja).not.toContain("把同一个提示词");
  });
});

// A page for each category (owner, 2026-12-27): the latest edition's waves of
// one category, set as the front page is.
describe("a section's page", () => {
  const slugs = (html: string) =>
    [...html.matchAll(/<a class="FrontSheet-(?:link|row-link)" href="\/topic\/([^"]+)"/g)].map(
      (m) => m[1],
    );

  test("the category's waves of the latest edition, each once, the tallest as the lead; its name the heading", async () => {
    const edition = await busy.edition();
    if (edition === null) throw new Error("busy has an edition");
    for (const [key, rows] of byCategory(edition.ranking)) {
      const html = await page(busy, `/section/${key}`);
      expect([...slugs(html)].sort()).toEqual(rows.map((r) => r.slug).sort());
      expect(slugs(html)[0]).toBe(rows[0]?.slug);
      expect(html).toContain(
        `<h1 class="type-section">${categoryName(key, translator("en"))}</h1>`,
      );
      expect(html).not.toContain("FrontSheet-subscribe");
    }
  });

  test("in the page's language, links included; marked in the nameplate's sections", async () => {
    const zh = await page(busy, "/zh-hans/section/agents");
    expect(zh).toContain('<h1 class="type-section">智能体</h1>');
    expect(zh).toContain(
      '<a class="LandingNameplate-link" href="/zh-hans/section/agents" aria-current="page">智能体</a>',
    );
    for (const slug of slugs(zh)) expect(zh).toContain(`href="/zh-hans/topic/${slug}"`);
    expect(zh).toContain("<title>智能体 · Breaker Delta</title>");
  });

  test("every page's sections: the front page, the default categories in their own order, then the rest", async () => {
    const html = await page(busy);
    const nav = html.slice(
      html.indexOf('<nav class="LandingNameplate-nav"'),
      html.indexOf("</nav>"),
    );
    expect([...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([
      "/",
      "/section/models",
      "/section/agents",
      "/section/developer-tools",
      "/section/open-source",
      "/section/research",
      "/section/infrastructure-chips",
      "/section/security",
      "/section/policy-business",
      "/reports",
      "/waves",
      "/tide",
      "/sources",
      "/about",
    ]);
  });

  test("a default category with no wave says so; an owner's own key with a wave has its page; any other key is a 404", async () => {
    const none = await ranked((row) => ({ ...row, category: null }));
    const empty = await page(none, "/section/models");
    expect(empty).toContain("No wave in this section in the 14:00 edition.");
    expect(empty).toContain('href="/">Back to the front page</a>');
    const own = await ranked((row, i) => (i === 0 ? { ...row, category: "robots" } : row));
    expect(await page(own, "/section/robots")).toContain('<h1 class="type-section">robots</h1>');
    const res = await createSite(() => busy).fetch(new Request("http://x/section/robots"));
    expect(res.status).toBe(404);
  });

  test("before the first scan: what the front page says", async () => {
    const html = await page(createFixtureReadQueries("fresh"), "/section/models");
    expect(html).toContain('<section class="EmptyState">');
    expect(html).not.toContain("FrontSheet");
  });
});
