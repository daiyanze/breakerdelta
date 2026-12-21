import { describe, expect, test } from "bun:test";
import type { RankRow, ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { byCategory, categoryName } from "../core/pages/categories.tsx";
import { createSite } from "../core/site.ts";
import { translator } from "../core/strings/index.ts";

// The latest front page's categories block (owner, 2026-12-20), as the
// site serves it. The site core cannot import fixtures (check-deps), so it
// is checked here.

const busy = createFixtureReadQueries("busy");

async function page(q: ReadQueries, path = "/"): Promise<string> {
  const res = await createSite(() => q).fetch(new Request(`http://x${path}`));
  expect({ path, status: res.status }).toEqual({ path, status: 200 });
  return res.text();
}

const block = (html: string) => {
  const from = html.indexOf('<section class="Categories"');
  return from < 0 ? "" : html.slice(from, html.indexOf("</section>", from));
};

/** The busy set with its ranking changed. */
async function ranked(change: (row: RankRow, i: number) => RankRow): Promise<ReadQueries> {
  const plain = await busy.edition();
  if (plain === null) throw new Error("busy has an edition");
  return { ...busy, edition: async () => ({ ...plain, ranking: plain.ranking.map(change) }) };
}

describe("the latest front page groups its waves by category", () => {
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

  test("the block is after the mosaic, one item per category, the tallest wave its heading", async () => {
    const html = await page(busy);
    const at = (part: string) => html.indexOf(part);
    expect(at('<section class="Mosaic"')).toBeLessThan(at('<section class="Categories"'));
    expect(html).not.toContain('<section class="Ranking"');
    const out = block(html);
    expect(out.split('<li class="Categories-item" id="section-').length - 1).toBe(8);
    expect(out).toContain(
      '<strong class="Categories-name">Infrastructure and chips</strong>' +
        '<span class="Categories-count">2 waves</span></p><h3 class="Categories-lead">' +
        '<a class="Categories-link" href="/topic/chipmaker-board-founder-ceo"',
    );
    expect(out).toContain('<span class="Categories-count">1 wave</span>');
    expect(out).not.toContain("robotaxi-permit-expands");
  });

  test("names are the page's language's; a key the strings do not know is shown as words", async () => {
    const zh = block(await page(busy, "/zh-hans/"));
    expect(zh).toContain('aria-label="板块"');
    expect(zh).toContain('<strong class="Categories-name">算力与芯片</strong>');
    expect(zh).toContain('<span class="Categories-count">2 个浪</span>');
    expect(categoryName("policy-business", translator("ja"))).toBe("政策とビジネス");
    expect(categoryName("space-launch", translator("en"))).toBe("space launch");
  });

  test("no wave has a category: no block; an earlier edition's page has none either", async () => {
    const plain = await ranked((row) => ({ ...row, category: null }));
    expect(await page(plain)).not.toContain('class="Categories"');
    const older = await page(busy, "/edition/20261119T0200");
    expect(older).toContain('<section class="Mosaic"');
    expect(older).not.toContain('class="Categories"');
  });
});

describe("the latest front page's section bar (owner, 2026-12-20)", () => {
  const bar = (html: string) => {
    const from = html.indexOf('<nav class="SectionNav"');
    return from < 0 ? "" : html.slice(from, html.indexOf("</nav>", from));
  };

  test("between the masthead and the news: the categories in their own fixed order", async () => {
    const html = await page(busy);
    const at = (part: string) => html.indexOf(part);
    expect(at("</header>")).toBeLessThan(at('<nav class="SectionNav"'));
    expect(at('<nav class="SectionNav"')).toBeLessThan(at('<section class="Mosaic"'));
    const names = [...bar(html).matchAll(/class="SectionNav-link" href="#section-([a-z-]+)"/g)];
    expect(names.map((m) => m[1])).toEqual([
      "models",
      "agents",
      "developer-tools",
      "open-source",
      "research",
      "infrastructure-chips",
      "security",
      "policy-business",
    ]);
  });

  test("a name's link leads to its category's item in the block; an owner's own key comes last", async () => {
    const html = await page(busy);
    for (const m of bar(html).matchAll(/class="SectionNav-link" href="#(section-[a-z-]+)"/g)) {
      expect(html).toContain(`<li class="Categories-item" id="${m[1]}">`);
    }
    const own = await ranked((row, i) => (i === 0 ? { ...row, category: "space-launch" } : row));
    const keys = [
      ...bar(await page(own)).matchAll(/class="SectionNav-link" href="#section-([a-z-]+)"/g),
    ];
    expect(keys.at(-1)?.[1]).toBe("space-launch");
    expect(bar(await page(own))).toContain(">space launch<");
  });

  test("新品 comes first: its launches, no numbers, its own labels, leading to its band", async () => {
    const html = await page(busy, "/zh-hans/");
    const first = bar(html).match(/class="SectionNav-link" href="#([a-z-]+)">([^<]+)</);
    expect(first?.slice(1)).toEqual(["band-launches", "新品"]);
    expect(html).toContain('id="band-launches"');
    const zh = bar(html);
    expect(zh).toContain('<p class="SectionNav-count">5 个新品</p>');
    expect(zh).toContain('<p class="SectionNav-label">排在最前的新品</p>');
    expect(zh).toContain(
      '<a class="SectionNav-lead-link" href="https://example.com/launch/l1" lang="en">',
    );
    const panel = zh.slice(0, zh.indexOf("#section-"));
    expect(panel).not.toContain("SectionNav-height");
    expect(panel).not.toContain("SectionNav-number");
  });

  test("a launch's line shows under its title in the band, in the page's language (ADR 0045)", async () => {
    const zh = await page(busy, "/zh-hans/");
    expect(zh).toContain(
      '<span class="SourceEchoes-summary" lang="zh">把同一个提示词并排交给几个模型运行的笔记本，可免费试用。</span>',
    );
    const ja = await page(busy, "/ja/");
    expect(ja).toContain("一つのプロンプトを複数のモデルで並べて実行するノート");
    expect(ja).not.toContain("把同一个提示词");
  });

  test("a panel: the category's name and count, its tallest wave with its summary, the next by height", async () => {
    const zh = bar(await page(busy, "/zh-hans/"));
    expect(zh).toContain('aria-label="板块"');
    expect(zh).toContain(
      '<p class="SectionNav-name">算力与芯片</p><p class="SectionNav-count">2 个浪</p>' +
        '<a class="SectionNav-all" href="#section-infrastructure-chips">看这个板块</a>',
    );
    expect(zh).toContain(
      '<summary class="SectionNav-toggle" aria-label="算力与芯片：展开这个板块的浪">',
    );
    expect(zh).toContain(
      '<p class="SectionNav-label">最高的浪</p><p class="SectionNav-lead-title">' +
        '<a class="SectionNav-lead-link" href="/zh-hans/topic/chipmaker-board-founder-ceo" lang="zh">' +
        "芯片厂董事会排除创始人回归 CEO 的可能</a></p>" +
        '<p class="SectionNav-summary" lang="zh">董事会在两天的会议后表示',
    );
    expect(zh).toContain(
      '<span class="SectionNav-height-note">浪高</span><span class="SectionNav-height-number">196</span>',
    );
    expect(zh).toContain(
      '<p class="SectionNav-label">这个板块还有</p><ul class="SectionNav-waves"><li>' +
        '<a class="SectionNav-wave" href="/zh-hans/topic/cloud-outage-postmortem"><span class="SectionNav-number">68</span>',
    );
    expect(zh).not.toContain("robotaxi-permit-expands");
  });

  test("no wave has a category: only 新品, or no bar; an earlier edition's page has none either", async () => {
    const plain = await ranked((row) => ({ ...row, category: null }));
    const only = [...bar(await page(plain)).matchAll(/class="SectionNav-link" href="#([a-z-]+)"/g)];
    expect(only.map((m) => m[1])).toEqual(["band-launches"]);
    const none = await createFixtureReadQueries("busy").edition();
    if (none === null) throw new Error("busy has an edition");
    const bare = {
      ...busy,
      edition: async () => ({
        ...none,
        launches: [],
        ranking: none.ranking.map((row) => ({ ...row, category: null })),
      }),
    };
    expect(await page(bare)).not.toContain('class="SectionNav"');
    expect(await page(busy, "/edition/20261119T0200")).not.toContain('class="SectionNav"');
  });
});
