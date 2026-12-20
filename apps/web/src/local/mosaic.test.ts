import { describe, expect, test } from "bun:test";
import type { RankRow, ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { createSite } from "../core/site.ts";

// The latest front page's mosaic (owner, 2026-12-19), as the site serves
// it. The site core cannot import fixtures (check-deps), so it is checked
// here.

const busy = createFixtureReadQueries("busy");

async function page(q: ReadQueries, path = "/"): Promise<string> {
  const res = await createSite(() => q).fetch(new Request(`http://x${path}`));
  expect({ path, status: res.status }).toEqual({ path, status: 200 });
  return res.text();
}

const main = (html: string) => html.slice(html.indexOf("<main"), html.indexOf("</main>"));

/** The busy set with its ranking changed. */
async function ranked(change: (row: RankRow, i: number) => RankRow): Promise<ReadQueries> {
  const plain = await busy.edition();
  if (plain === null) throw new Error("busy has an edition");
  return { ...busy, edition: async () => ({ ...plain, ranking: plain.ranking.map(change) }) };
}

const tones = (html: string) =>
  [
    ...html.matchAll(
      /<article class="Mosaic-(?:lead|tile)"(?: data-size="\w+")? data-tone="(\w+)"/g,
    ),
  ].map((m) => m[1]);

describe("the latest front page is the mosaic", () => {
  test("the lead is the tallest wave: its headline, its height and what the sources say of it", async () => {
    const edition = await busy.edition();
    const top = edition?.ranking[0];
    if (top === undefined) throw new Error("busy has waves");
    // After the section bar (`categories.test.ts`).
    const html = main(await page(busy)).replace(/<nav class="SectionNav"[\s\S]*?<\/nav>/, "");
    expect(html).toStartWith(
      '<main class="page" id="main" tabindex="-1"><section class="Mosaic" aria-label="Front page">',
    );
    expect(html).toContain(
      '<strong class="Mosaic-flag">Lead</strong><span>Tallest wave of the 14:00 edition</span>',
    );
    expect(html).toContain(
      `<h2 class="Mosaic-lead-title"><a class="Mosaic-link" href="/topic/${top.slug}" lang="en">`,
    );
    expect(html).toContain(
      `<p class="Mosaic-lead-meta">${top.sourceCount} independent sources, ${top.echoCount} echoes</p>`,
    );
    expect(html).toContain(`<span class="Mosaic-height-number">${Math.round(top.height)}</span>`);
    // The three tiers, the index and the newspaper box are on an edition's own page.
    for (const gone of ["Headline", "IndexRow", "NewsBox", "band-front"]) {
      expect(html).not.toContain(gone);
    }
  });

  test("code decides a tile's tone: formed today (the site's day) is new, down over 24 hours is fading", async () => {
    const edition = await busy.edition();
    if (edition === null) throw new Error("busy has an edition");
    const today = edition.startsAt;
    const before = "2026-11-10T03:00:00Z";
    const q = await ranked((row, i) => ({
      ...row,
      formedAt: i === 1 ? today : before,
      change24h: i < 6 ? ([12.6, null, -12.6, 0.4, -0.4, null][i] as number | null) : 5,
    }));
    const html = main(await page(q));
    expect(tones(html).slice(0, 6)).toEqual(["up", "new", "fading", "up", "up", "up"]);
    expect(html).toContain(
      '<span class="Mosaic-height-note">Wave height, up 13% in 24 hours</span>',
    );
    const deltas = [...html.matchAll(/<p class="Mosaic-figures">.*?<\/p>/g)].map(
      (m) => /<span class="Mosaic-delta">([^<]+)</.exec(m[0])?.[1] ?? "",
    );
    // A rounded 0 is level and says nothing; so does a wave back up with no change to name.
    expect(deltas.slice(0, 5)).toEqual(["New", "Down 13%", "", "", ""]);
  });

  test("the subscribe tile only when the site sends email, with its own field; the footer keeps its form", async () => {
    const html = await page(busy, "/zh-hans/");
    const from = html.indexOf('<div class="Mosaic-subscribe">');
    const tile = html.slice(from, html.indexOf("</bd-island>", from));
    expect(tile).toContain('action="/zh-hans/subscribe"');
    expect(tile).toContain('id="mosaic-email"');
    expect(tile).toContain("新成的浪，寄到你的邮箱。");
    expect(html.match(/<form class="SubscribeForm-form"/g)).toHaveLength(2);
    const off: ReadQueries = {
      ...busy,
      siteMeta: async () => ({ ...(await busy.siteMeta()), mail: { enabled: false } }),
    };
    const none = await page(off);
    expect(none).not.toContain("Mosaic-subscribe");
    expect(none).not.toContain('<form class="SubscribeForm-form"');
  });

  test("the last tile is the subscribe form with Delta; the list has the link to every wave of today", async () => {
    const html = main(await page(busy));
    // The form is after the waves' tiles, and Breaker is not drawn on it.
    expect(html.indexOf('<div class="Mosaic-subscribe">')).toBeGreaterThan(
      html.lastIndexOf('<article class="Mosaic-tile"'),
    );
    const tile = html.slice(
      html.indexOf('<div class="Mosaic-subscribe">'),
      html.indexOf('class="Mosaic-more"'),
    );
    // Its button is a small newsstand: the cat of the old stand on its roof, beside the form.
    expect(tile).toContain(
      '</bd-island><div class="Mosaic-stand" aria-hidden="true"><bd-island name="NewsstandCat"',
    );
    expect(tile).not.toContain("Mosaic-cat");
    expect(tile).not.toContain('data-mascot="breaker"');
    expect(html).toContain('<a class="Mosaic-all" href="/waves">See all of today’s waves</a>');
    for (const gone of ["Mosaic-whole", "Mosaic-paper", "NextEdition", "/edition/", "Ranking"]) {
      expect({ gone, there: html.includes(gone) }).toEqual({ gone, there: false });
    }
    // A site that sends no email: the tile is the way to the ranking.
    const off: ReadQueries = {
      ...busy,
      siteMeta: async () => ({ ...(await busy.siteMeta()), mail: { enabled: false } }),
    };
    const none = main(await page(off));
    expect(none).toContain(
      '<div class="Mosaic-whole"><h3 class="Mosaic-whole-title">' +
        '<a class="Mosaic-whole-link" href="/waves">See all of today’s waves</a></h3>',
    );
    expect(none.split('href="/waves"').length - 1).toBe(1);
  });

  test("the lead and the wide tiles show the summary in the page's language; no other language stands in", async () => {
    const edition = await busy.edition();
    if (edition === null) throw new Error("busy has an edition");
    const count = (html: string) => html.split('<p class="Mosaic-summary"').length - 1;
    const withOne = (lang: string) =>
      edition.ranking.slice(0, 6).filter((r) => r.summaries.some((s) => s.lang === lang)).length;
    const en = main(await page(busy));
    expect(en).toContain(
      '<p class="Mosaic-summary" lang="en">The board said after a two-day meeting',
    );
    expect(count(en)).toBe(withOne("en"));
    const zh = main(await page(busy, "/zh-hans/"));
    expect(zh).toContain('<p class="Mosaic-summary" lang="zh">董事会在两天的会议后表示');
    expect(count(zh)).toBe(withOne("zh"));
    expect(withOne("en")).toBeGreaterThan(0);
    // The list under the tiles has none.
    const list = en.slice(en.indexOf('class="Mosaic-more"'));
    expect(list).not.toContain("Mosaic-summary");
  });

  test("in each language; a headline keeps its own", async () => {
    const zh = main(await page(busy, "/zh-hans/"));
    expect(zh).toContain('<section class="Mosaic" aria-label="头版">');
    expect(zh).toContain(
      '<strong class="Mosaic-flag">头条</strong><span>14:00 版此刻最高的浪</span>',
    );
    expect(zh).toContain('<a class="Mosaic-all" href="/zh-hans/waves">看今天所有的浪</a>');
    const ja = main(await page(busy, "/ja/"));
    expect(ja).toContain('<strong class="Mosaic-flag">トップ</strong>');
    expect(ja).toContain('href="/ja/topic/');
  });

  test("no wave up: the empty state, no mosaic", async () => {
    expect(await page(createFixtureReadQueries("fresh"))).not.toContain("Mosaic");
  });

  test("an edition's own page is the mosaic too: its day on the lead, the way back, every other wave in the list", async () => {
    const slot = "20261119T0200";
    const then = await busy.edition({ slot });
    if (then === null) throw new Error("busy has that edition");
    const older = main(await page(busy, `/edition/${slot}`));
    expect(older).toContain('<section class="Mosaic" aria-label="Front page">');
    expect(older).not.toContain('aria-labelledby="band-front"');
    for (const gone of ["NewsBox", "Headline", 'class="Index"', "TideTable"]) {
      expect({ gone, there: older.includes(gone) }).toEqual({ gone, there: false });
    }
    expect(older).toContain("Tallest wave of the 11:00 edition, Nov 19");
    expect(older).toContain('<a class="Mosaic-all" href="/">Back to the latest edition</a>');
    // The tiles and the list hold that run's waves, all of them, and no link to the ranking of the latest.
    const slugs = [...older.matchAll(/href="\/topic\/([^"]+)"/g)].map((m) => m[1]);
    expect(slugs).toEqual(then.ranking.map((r) => r.slug));
    expect(older).not.toContain('href="/waves"');
    // In its language, the way back stays in it.
    const zh = main(await page(busy, `/zh-hans/edition/${slot}`));
    expect(zh).toContain("11月19日 11:00 版最高的浪");
    expect(zh).toContain('<a class="Mosaic-all" href="/zh-hans/">回到最新一版</a>');
    // The latest edition's own page has no way back and links to the ranking.
    const latest = main(await page(busy, "/edition/20261119T0500"));
    expect(latest).not.toContain("Back to the latest edition");
    expect(latest).toContain("Tallest wave of the 14:00 edition<");
  });
});
