import { describe, expect, test } from "bun:test";
import type { RankRow, ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { createSite } from "../core/site.ts";

// The latest front page's news (owner, 2026-12-22), as the site serves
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
    expect(html).not.toContain("Mosaic-kicker");
    expect(html).toContain(
      `<h2 class="Mosaic-lead-title"><a class="Mosaic-link" href="/topic/${top.slug}" lang="en">`,
    );
    expect(html).toContain(`<p class="Mosaic-meta"><span>${top.sourceCount} sources</span></p>`);
    expect(html).toContain(`<span class="Mosaic-height-number">${Math.round(top.height)}</span>`);
    // The three tiers, the index and the newspaper box are on an edition's own page.
    for (const gone of ["Headline", "IndexRow", "NewsBox", "band-front"]) {
      expect(html).not.toContain(gone);
    }
  });

  test("the stories are the waves that are rising, by rank: up over 24 hours as shown rounded, or not up then", async () => {
    const edition = await busy.edition();
    if (edition === null) throw new Error("busy has an edition");
    const slugs = edition.ranking.map((r) => r.slug);
    const before = "2026-11-10T03:00:00Z";
    const q = await ranked((row, i) => ({
      ...row,
      formedAt: before,
      change24h: i === 1 || i === 7 ? null : ([12.6, 0, -12.6, 0.4, 5.2, -0.4][i] ?? -3),
    }));
    const html = main(await page(q));
    const shown = [...html.matchAll(/<a class="Mosaic-link" href="\/topic\/([^"]+)"/g)];
    expect(shown.map((m) => m[1])).toEqual([0, 1, 4, 7].map((i) => slugs[i] ?? ""));
    expect(html).toContain('<h2 class="Mosaic-name">Rising now</h2>');
    expect(html).toContain('<span class="Mosaic-height-note">Up 13% in 24 hours</span>');
    expect(html).toContain(`<span>${edition.ranking[4]?.sourceCount} sources, up 5%</span>`);
    // None rising: the waves after the lead, as they rank.
    const level = main(await page(await ranked((row) => ({ ...row, change24h: 0 }))));
    expect(level).toContain('<h2 class="Mosaic-name">More waves</h2>');
    expect(level).toContain(`<a class="Mosaic-link" href="/topic/${slugs[1]}"`);
  });

  test("each story has its area chart; a wave younger than the trend has a shorter one", async () => {
    const html = main(await page(busy));
    const widths = [...html.matchAll(/class="WavePeek-area" viewBox="0 0 (\d+) \d+"/g)].map((m) =>
      Number(m[1]),
    );
    expect(widths).toHaveLength(6);
    expect(widths[0]).toBe(200);
    // The third story has been up almost as long as the trend reaches; the last for one run.
    expect(widths[3]).toBe(104);
    expect(widths[1]).toBeLessThan(104);
    expect(widths[5]).toBeLessThan(widths[1] ?? 0);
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

  test("the grid's last tile is the subscribe form with Delta; under it the link to every wave", async () => {
    const html = main(await page(busy));
    // The form is after the waves' tiles, and Breaker is not drawn on it.
    expect(html.indexOf('<div class="Mosaic-subscribe">')).toBeGreaterThan(
      html.lastIndexOf('<article class="Mosaic-story"'),
    );
    const tile = html.slice(
      html.indexOf('<div class="Mosaic-subscribe">'),
      html.indexOf('class="Mosaic-end"'),
    );
    // Its button is a small newsstand: the cat of the old stand on its roof, beside the form.
    expect(tile).toContain(
      '</bd-island><div class="Mosaic-stand" aria-hidden="true"><bd-island name="NewsstandCat"',
    );
    expect(tile).not.toContain("Mosaic-cat");
    expect(tile).not.toContain('data-mascot="breaker"');
    expect(html).toContain('<a class="Mosaic-all" href="/waves">See all 16 waves</a>');
    for (const gone of [
      "Mosaic-whole",
      "Mosaic-paper",
      "NextEdition",
      "/edition/",
      'class="Ranking',
    ]) {
      expect({ gone, there: html.includes(gone) }).toEqual({ gone, there: false });
    }
    // A site that sends no email: a story takes the form's place.
    const off: ReadQueries = {
      ...(await ranked((row) => ({ ...row, change24h: 5 }))),
      siteMeta: async () => ({ ...(await busy.siteMeta()), mail: { enabled: false } }),
    };
    expect(main(await page(off)).split('<article class="Mosaic-story"').length - 1).toBe(6);
  });

  test("the lead and the stories show one sentence of the summary, in the page's language only", async () => {
    const en = main(await page(busy));
    expect(en).toContain(
      '<p class="Mosaic-summary" lang="en">The board said after a two-day meeting',
    );
    const zh = main(await page(busy, "/zh-hans/"));
    const said = [...zh.matchAll(/<p class="Mosaic-summary" lang="zh">([^<]+)</g)].map((m) => m[1]);
    expect(said.length).toBeGreaterThan(1);
    for (const text of said) expect(text?.indexOf("。")).toBe((text?.length ?? 0) - 1);
    expect(zh).not.toContain('<p class="Mosaic-summary" lang="en"');
  });

  test("the waves seen here first, by hours before the mainstream press; the launches; blocks with nothing are left out", async () => {
    const html = main(await page(busy));
    const hours = [...html.matchAll(/FrontBlocks-hours-number">(\d+)</g)].map((m) => Number(m[1]));
    expect(hours).toEqual([63, 43, 21, 9]);
    expect(html).toContain('id="band-launches"');
    expect(html).toContain("heat 412</p>");
    const none = await ranked((row) => ({ ...row, event: null }));
    expect(main(await page(none))).not.toContain("Before the mainstream press");
  });

  test("in each language; a headline keeps its own", async () => {
    const zh = main(await page(busy, "/zh-hans/"));
    expect(zh).toContain('<section class="Mosaic" aria-label="头版">');
    expect(zh).toContain('<h2 class="Mosaic-name">新起的浪</h2>');
    expect(zh).toContain('<a class="Mosaic-all" href="/zh-hans/waves">看全部 16 个浪</a>');
    const ja = main(await page(busy, "/ja/"));
    expect(ja).toContain("いま立ち上がる波");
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
    expect(latest).not.toContain("Tallest wave of the");
  });
});
