import { describe, expect, test } from "bun:test";
import { type Edition, EditionSchema, type RankRow } from "@bd/contracts";
import { BEATS } from "./beats.ts";
import { createLanding } from "./landing.ts";
import { STRINGS } from "./strings/index.ts";

const beat = BEATS[0];
if (beat === undefined) throw new Error("no beat");

function row(
  rank: number,
  height: number,
  headline: string,
  own?: { lang: string; text: string },
): RankRow {
  return {
    slug: `wave-${rank}`,
    headlines: own === undefined ? [{ lang: "en", text: headline }] : [],
    shortTitles: [],
    sourceHeadline: own ?? { lang: "en", text: `source ${headline}` },
    rank,
    height,
    change24h: null,
    sourceCount: 2,
    echoCount: 3,
    state: "up",
    formedAt: "2026-12-10T01:00:00Z",
    trend: [height],
    image: null,
    event: null,
    category: null,
    summaries: [],
  };
}

/** A test board: every figure and headline here is the test's, none the boards'. */
function board(ranking: RankRow[], waveCount = ranking.length, formedToday = 2): Edition {
  return EditionSchema.parse({
    slot: "20261210T0300",
    startsAt: "2026-12-10T03:00:00Z",
    label: "12:00",
    seaState: "calm",
    waveCount,
    formedToday,
    ranking,
    tideTable: [],
    ebb: { notices: [], wentFlat24h: 0 },
    verdicts: { due: [], recent: [] },
    classifieds: { total: 0, items: [] },
  });
}

const FULL = board(
  [
    row(1, 1234.6, "Alpha wave"),
    row(2, 88.2, "Beta wave"),
    row(3, 70, "Gamma", { lang: "fr", text: "Vague gamma" }),
    row(4, 10, "Delta wave"),
  ],
  4,
  2,
);

async function page(path: string, read: (b: typeof beat) => Promise<Edition | null>) {
  const landing = createLanding({ beats: BEATS, boards: read });
  return (await landing.fetch(new Request(`https://example.org${path}`))).text();
}
const between = (html: string) => html.slice(html.indexOf("<main"), html.indexOf("</main>"));

describe("what the front page takes from the board (issue 485; owner, 2026-12-28)", () => {
  test("with the board: the tallest wave's picture, today's news and the sea report's three figures", async () => {
    const html = between(await page("/", async () => FULL));
    // The picture: the tallest wave, its sources, echoes and height (whole and ungrouped, as the site's).
    expect(html).toContain(
      `<p class="LandingFront-wave-headline"><a href="${beat.origin}/topic/wave-1">Alpha wave</a></p>`,
    );
    expect(html).toContain("<li>2 independent sources, 3 echoes</li><li>Height 1235</li>");
    expect(html).toContain('class="LandingFront-chart"');
    // The news: the same wave as the lead, then the next ones.
    expect(html).toContain(
      `<h3 class="LandingFront-lead-headline"><a href="${beat.origin}/topic/wave-1">Alpha wave</a></h3>`,
    );
    expect(html).toContain(`<a href="${beat.origin}/topic/wave-2">Beta wave</a>`);
    expect(html).toContain(`<a href="${beat.origin}/topic/wave-3" lang="fr">Vague gamma</a>`);
    expect(html).toContain("Delta wave");
    // The sea report.
    expect(html).toContain(`<dt>${STRINGS.en["landing.beat.waves"]}</dt><dd>4</dd>`);
    expect(html).toContain(`<dt>${STRINGS.en["landing.beat.formed"]}</dt><dd>2</dd>`);
    expect(html).toContain(`<dt>${STRINGS.en["landing.beat.tallest"]}</dt><dd>1235</dd>`);
    expect(html).toContain(STRINGS.en["landing.front.sea.calm"]);
  });

  test("the lead carries its summary in the page's language, when the board has one", async () => {
    const withSummary = board([
      {
        ...row(1, 50, "Alpha wave"),
        summaries: [
          { lang: "en", text: "An invented summary." },
          { lang: "ja", text: "作りものの要約。" },
        ],
      },
    ]);
    expect(between(await page("/ja/", async () => withSummary))).toContain(
      '<p class="LandingFront-summary">作りものの要約。</p>',
    );
    expect(between(await page("/zh-hans/", async () => withSummary))).not.toContain(
      "LandingFront-summary",
    );
  });

  test("numbers and labels follow the page's language", async () => {
    const html = between(await page("/ja/", async () => FULL));
    expect(html).toContain(STRINGS.ja["landing.beat.waves"]);
    expect(html).toContain(beat.name.ja);
    expect(html).toContain("<dd>1235</dd>");
    expect(html).toContain(`href="${beat.origin}/ja/"`); // the beat's front page in Japanese
    expect(html).toContain(`href="${beat.origin}/ja/topic/wave-1"`);
  });

  test("a source's own headline as the tallest wave keeps its language", async () => {
    const lead = board([
      row(1, 50, "x", { lang: "de", text: "Eine Welle" }),
      row(2, 40, "Beta wave"),
    ]);
    const html = between(await page("/", async () => lead));
    expect(html).toContain(`<a href="${beat.origin}/topic/wave-1" lang="de">Eine Welle</a>`);
  });

  test("without a board, no picture, no news and no sea report, and the page still renders", async () => {
    const res = await createLanding({ beats: BEATS, boards: async () => null }).fetch(
      new Request("https://example.org/zh-hans/"),
    );
    expect(res.status).toBe(200);
    const html = between(await res.text());
    for (const part of ["LandingFront-wave", "LandingFront-news", "LandingFront-sea"])
      expect(html).not.toContain(part);
    expect(html).toContain("LandingFront-article");
    expect(html).toContain("LandingFront-coupon");
    expect(html).toContain(`href="${beat.origin}/zh-hans/"`);
  });

  test("with no wave up, the sea report's two figures and neither picture nor news", async () => {
    const html = between(await page("/", async () => board([], 0, 0)));
    expect(html.match(/<dt>/g)?.length).toBe(2);
    expect(html).not.toContain("LandingFront-wave");
    expect(html).not.toContain("LandingFront-news");
  });

  test("only live beats are in the index, and 'your own beat' comes after them", async () => {
    const beats = [
      beat,
      {
        ...beat,
        slug: "not-live",
        origin: "https://not-live.example.org",
        live: false,
        bindings: { site: "NOT_LIVE_SITE", subscriptions: "NOT_LIVE_SUBS" },
        name: { en: "Hidden beat", zh: "隐藏", "zh-Hant": "隱藏", ja: "隠し" },
      },
      {
        ...beat,
        slug: "second",
        origin: "https://second.example.org",
        bindings: { site: "SECOND_SITE", subscriptions: "SECOND_SUBS" },
        name: { en: "Second beat", zh: "第二", "zh-Hant": "第二", ja: "第二" },
      },
    ];
    const landing = createLanding({ beats, boards: async () => null });
    const html = between(await (await landing.fetch(new Request("https://example.org/"))).text());
    expect(html).not.toContain("Hidden beat");
    expect(html).not.toContain("not-live.example.org");
    expect(html.match(/class="LandingFront-live"/g)?.length).toBe(2);
    expect(html.indexOf("Second beat")).toBeLessThan(html.indexOf(STRINGS.en["landing.own.title"]));
  });

  test("the board is read only for the front page, each live beat once", async () => {
    const asked: string[] = [];
    const landing = createLanding({
      beats: BEATS,
      boards: async (b) => (asked.push(b.slug), null),
    });
    await landing.fetch(new Request("https://example.org/nowhere"));
    expect(asked).toEqual([]);
    await landing.fetch(new Request("https://example.org/"));
    expect(asked).toEqual([beat.slug]);
  });

  test("the cache write goes to the background when the adapter gives one, and the answer does not wait for it", async () => {
    const work: Promise<unknown>[] = [];
    const { createBoardReader } = await import("./live.ts");
    const read = createBoardReader({
      reach: () => async () => Response.json(FULL),
      // A write that never ends: awaited, the answer would never come.
      cache: { get: async () => undefined, put: () => new Promise<void>(() => {}) },
    });
    const landing = createLanding({ beats: BEATS, boards: read });
    const res = await landing.fetch(new Request("https://example.org/"), (p) => work.push(p));
    expect(res.status).toBe(200);
    expect(work.length).toBe(1);
  });
});
