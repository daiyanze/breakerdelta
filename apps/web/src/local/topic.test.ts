import { describe, expect, test } from "bun:test";
import type { Language } from "@bd/contracts";
import { type Edition, type ReadQueries, type TopicPage, TopicPageSchema } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { prefixOf } from "../core/languages.ts";
import { FIRST_SEEN_ROWS } from "../core/pages/first-seen.ts";
import { createSite } from "../core/site.ts";

// #125 and the redesign of 2026-12-22: the topic page, from the read contracts. The site core
// cannot import fixtures (check-deps), so it is checked here.

const SLUG = "chipmaker-board-founder-ceo";

function get(q: ReadQueries | null, path: string, headers: Record<string, string> = {}) {
  return createSite(() => q).fetch(new Request(`http://x${path}`, { headers }));
}

async function topic(q: ReadQueries, slug: string): Promise<TopicPage> {
  const lookup = await q.topic(slug);
  if (lookup?.kind !== "topic") throw new Error(`no topic ${slug}`);
  return lookup.topic;
}

/** The page of the busy set's board 03 topic with `change` made to it. */
async function changed(
  change: Partial<TopicPage>,
  opts: { path?: string; edition?: (e: Edition | null) => Edition | null } = {},
): Promise<string> {
  const base = createFixtureReadQueries("busy");
  const page = TopicPageSchema.parse({ ...(await topic(base, SLUG)), ...change });
  const q: ReadQueries = {
    ...base,
    topic: async () => ({ kind: "topic", topic: page }),
    edition: async () => {
      const e = await base.edition();
      return opts.edition === undefined ? e : opts.edition(e);
    },
  };
  return (await get(q, opts.path ?? `/topic/${SLUG}`)).text();
}

const main = (html: string) => html.slice(html.indexOf("<main"), html.indexOf("</main>") + 7);
/** What the water says before anyone moves its mark: the height, when, and what was known. */
const told = (html: string) => {
  const from = html.indexOf('<div class="WaveScrub-told">');
  const words = html.slice(from, html.indexOf("</div>", from));
  return [...words.matchAll(/>([^<>]+)</g)].map((m) => (m[1] ?? "").replaceAll("\u00a0", " "));
};

describe("the topic page", () => {
  test("in this order: the headline; the summary and the wave beside the facts and what to read next; who had it first", async () => {
    const res = await get(createFixtureReadQueries("busy"), `/topic/${SLUG}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    const m = main(html);
    expect(html).toContain(
      "<title>Chipmaker board rules out bringing back its founder CEO · Breaker Delta</title>",
    );
    expect(m).toStartWith(
      '<main class="page" id="main" tabindex="-1"><article class="StorySheet" aria-labelledby="topic-title">',
    );
    // The newspaper's story page (2026-12-28): the section, the headline and one line, centred.
    expect(m).toContain(
      '<a class="StorySheet-section" href="/section/infrastructure-chips">Infrastructure and chips</a>',
    );
    expect(m).toContain('<p class="StorySheet-byline">6 independent sources, 31 echoes</p>');
    expect(m).toContain(
      '<div class="StorySheet-main"><section class="TopicHeader" aria-labelledby="topic-title" data-sheet="true">',
    );
    // The rail: what the read model says of the wave.
    const facts = [...m.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map((x) => [x[1], x[2]]);
    expect(facts).toEqual([
      ["Height now", "196"],
      ["High water", "205, Nov 13"],
      ["Became a wave", "Nov 12"],
      ["From first report to wave", "1 h"],
      ["Ahead of the mainstream press", "3 h"],
    ]);
    expect([...m.matchAll(/aria-labelledby="([^"]+)"/g)].map((x) => x[1])).toEqual([
      "topic-title",
      "topic-title",
      "topic-life",
      "next-waves",
      "first-seen",
    ]);
    expect(m).toContain('lang="en">Chipmaker board rules out bringing back its founder CEO</h1>');
    // The page's one h1 is the headline; the wordmark is not a heading, and
    // no section of the masthead is the current page.
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<a class="LandingNameplate-link" href="/">Front page</a>');
    expect(html).toContain('<footer class="Footer">');
  });

  test("Copy link copies this page's path in this language; the JSON is the topic's", async () => {
    const q = createFixtureReadQueries("busy");
    const en = main(await (await get(q, `/topic/${SLUG}?x=1`)).text());
    expect(en).toContain(
      `<bd-island name="CopyLink" props="{&quot;path&quot;:&quot;/topic/${SLUG}&quot;,&quot;label&quot;:&quot;Copy link&quot;,&quot;copied&quot;:&quot;Copied&quot;,&quot;failed&quot;:&quot;Not copied&quot;}">`,
    );
    expect(en).toContain(`<a class="TopicHeader-json" href="/api/v1/topics/${SLUG}">JSON</a>`);
    const zh = main(await (await get(q, `/zh-hans/topic/${SLUG}`)).text());
    expect(zh).toContain(`{&quot;path&quot;:&quot;/zh-hans/topic/${SLUG}&quot;`);
    expect(zh).toContain(`href="/api/v1/topics/${SLUG}"`);
  });

  test("in Chinese and Japanese: its headline, its summary and its section names", async () => {
    const q = createFixtureReadQueries("busy");
    for (const [path, lang, first, next] of [
      ["zh-hans", "zh", "谁先说的", "接着读"],
      ["ja", "ja", "最初に伝えたのは", "続けて読む"],
    ] as const) {
      const m = main(await (await get(q, `/${path}/topic/${SLUG}`)).text());
      expect(m).toMatch(new RegExp(`<h1 [^>]*lang="${lang}">`));
      expect(m).toContain(`<p class="TopicHeader-body" lang="${lang}">`);
      expect(m).toContain(`id="first-seen">${first}</h2>`);
      expect(m).toContain(`id="next-waves">${next}</h2>`);
    }
  });

  test("a topic with no summary keeps its source's headline", async () => {
    const q = createFixtureReadQueries("busy");
    const plain = await topic(q, "open-weights-quarter-price");
    expect(plain.summary.status).toBe("none");
    const zh = main(await (await get(q, "/zh-hans/topic/open-weights-quarter-price")).text());
    expect(plain.headlines).toEqual([]);
    expect(zh).toContain(`lang="en">${plain.sourceHeadline.text}</h1>`);
  });

  test("a withdrawn summary leaves the wave as it is", async () => {
    const q = createFixtureReadQueries("busy");
    const page = await topic(q, "retailer-extension-recall");
    expect(page.summary.status).toBe("withdrawn");
    const res = await get(q, "/topic/retailer-extension-recall");
    expect(res.status).toBe(200);
    expect(told(main(await res.text()))[0]).toBe(String(Math.round(page.height)));
  });

  test("a flat topic (issue 151): a line under the headline, and its peak on pale water", async () => {
    const q = createFixtureReadQueries("busy");
    const m = main(await (await get(q, "/topic/chipmaker-arizona-plant-delay")).text());
    expect(m).toContain(
      '<div class="TopicHeader-words"><p class="TopicHeader-note">This wave went flat on Nov 12.</p>',
    );
    // No category in the latest edition: no section line; flat: no height now.
    expect(m).not.toContain("StorySheet-kicker");
    expect(m).not.toContain("<dt>Height now</dt>");
    expect(m).toContain('data-flat="true"');
    expect(told(m)).toEqual([
      "142",
      "Nov 10, 09:00",
      "at its peak",
      "Chipmaker delays its Arizona plant by a year",
    ]);
  });

  test("every topic of every fixture set is served in every language", async () => {
    for (const set of ["busy", "quiet", "fresh"] as const) {
      const q = createFixtureReadQueries(set);
      const { languages, defaultLanguage } = await q.siteMeta();
      const ranking = (await q.edition())?.ranking ?? [];
      for (const row of ranking) {
        for (const lang of languages) {
          const path = `${lang === defaultLanguage ? "" : `/${prefixOf(lang)}`}/topic/${row.slug}`;
          const want = (await q.topic(row.slug)) === null ? 404 : 200;
          expect({ path, status: (await get(q, path)).status }).toEqual({ path, status: want });
        }
      }
    }
  });
});

// #151: the topic page later in its life (board 44). The verdict's states are
// under "the call".
describe("a topic later in its life, issue 151", () => {
  const aside = (html: string) =>
    [...html.matchAll(/<p class="TopicHeader-note">(.*?)<\/p>/g)].map((m) => m[1]);

  test("merged: one line under the headline per topic taken in, its name in its own language", async () => {
    const q = createFixtureReadQueries("busy");
    const want = {
      "": 'Includes “<span lang="en">Chipmaker founder ousted</span>”, merged on Nov 14 with 9 reports.',
      "/zh-hans": '包含“<span lang="zh">芯片厂创始人出局</span>”，于11月14日并入，有 9 条报道。',
      "/ja": '「<span lang="ja">半導体創業者の解任</span>」を11月14日に統合しました（報道 9 件）。',
    };
    for (const [prefix, line] of Object.entries(want)) {
      const html = await (await get(q, `${prefix}/topic/${SLUG}`)).text();
      expect(aside(html)).toEqual([line]);
    }
  });

  test("merged, with no published summary: the topic taken in is named by its source's headline", async () => {
    const { mergedFrom } = await topic(createFixtureReadQueries("busy"), SLUG);
    const one = mergedFrom.map((m) => ({
      ...m,
      echoCount: 1,
      sourceHeadline: { lang: "de", text: "Gründer weg" },
    }));
    const summary = {
      status: "withdrawn" as const,
      withdrawnAt: "2026-11-15T09:00:00+09:00",
      reason: [{ lang: "en" as const, text: "x" }],
    };
    expect(aside(await changed({ mergedFrom: one, summary }))).toEqual([
      'Includes “<span lang="de">Gründer weg</span>”, merged on Nov 14 with 1 report.',
    ]);
    expect(aside(await changed({ mergedFrom: [] }))).toEqual([]);
  });

  test("a flat topic that took in another: the flat line first, then the merge", async () => {
    const flat = { state: "flat" as const, rank: null, wentFlatAt: "2026-11-18T09:00:00+09:00" };
    const lines = aside(await changed(flat));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toStartWith("This wave went flat on Nov 18.");
    expect(lines[1]).toStartWith("Includes “");
  });

  // ADR 0038, section 7: with radar's facts, "went flat" is ebbing or closed.
  const facts = (state: "ebb" | "closed") => ({
    state,
    early: 40,
    heat: 3,
    leadHours: 30,
    toWaveHours: 2.5,
    rising: false,
  });
  const flat = { state: "flat" as const, rank: null, wentFlatAt: "2026-11-18T09:00:00+09:00" };

  test("an ebbing wave (radar): ebbing, not flat, in every place the page said flat", async () => {
    const html = await changed({ ...flat, event: facts("ebb") });
    expect(aside(html)[0]).toBe("This wave began to ebb on Nov 18.");
    expect(html).not.toContain("went flat");
    const zh = await changed({ ...flat, event: facts("ebb") }, { path: `/zh-hans/topic/${SLUG}` });
    expect(aside(zh)[0]).toStartWith("这个浪自11月18日起退潮");
  });

  test("a closed event (radar): closed, with no date", async () => {
    const html = await changed({ ...flat, event: facts("closed") });
    expect(aside(html)[0]).toBe("This story closed: nothing new joined it for days.");
  });

  test("a flat topic keeps every section, and one with no time says no day", async () => {
    const q = createFixtureReadQueries("busy");
    for (const slug of ["chipmaker-arizona-plant-delay", "browser-ships-local-model"]) {
      const html = await (await get(q, `/topic/${slug}`)).text();
      for (const id of ["topic-title", "topic-life", "first-seen"]) {
        expect(html).toContain(`aria-labelledby="${id}"`);
      }
    }
    expect(aside(await changed({ ...flat, wentFlatAt: null }))[0]).toBe("This wave went flat.");
  });

  test("old links, old share cards and QR codes: every address of the merged topic moves permanently", async () => {
    const q = createFixtureReadQueries("busy");
    const meta = await q.siteMeta();
    // A card and its QR code carry the topic's page in the card's language (#129).
    for (const lang of meta.languages) {
      const prefix = lang === meta.defaultLanguage ? "" : `/${prefixOf(lang)}`;
      for (const query of ["", "?utm_source=qr"]) {
        const res = await get(q, `${prefix}/topic/chipmaker-founder-ousted${query}`);
        expect(res.status).toBe(301);
        expect(res.headers.get("location")).toBe(`${prefix}/topic/${SLUG}${query}`);
        const to = await get(q, res.headers.get("location") ?? "");
        expect(to.status).toBe(200);
      }
    }
  });
});

describe("a slug that is not a topic's page", () => {
  test("no topic: 404, in any language and for any text in its place", async () => {
    const q = createFixtureReadQueries("busy");
    for (const slug of ["nope", "constructor", "__proto__", "caf%C3%A9", "a%2Fb", "A B"]) {
      for (const prefix of ["", "/zh-hans"]) {
        const res = await get(q, `${prefix}/topic/${slug}`);
        expect({ slug, status: res.status }).toEqual({ slug, status: 404 });
        // The not-found page (#138), never a page about another topic.
        const html = await res.text();
        expect(html).toContain('class="LandingNotFound"');
        expect(html).not.toContain("TopicHeader");
      }
    }
    expect((await get(q, "/topic/")).status).toBe(404);
    expect((await get(q, `/topic/${SLUG}/more`)).status).toBe(404);
    expect((await get(createFixtureReadQueries("fresh"), `/topic/${SLUG}`)).status).toBe(404);
  });

  test("a merged topic moves permanently to the surviving one, in its language, query kept", async () => {
    const q = createFixtureReadQueries("busy");
    for (const [path, to] of [
      ["/topic/chipmaker-founder-ousted", `/topic/${SLUG}`],
      ["/zh-hans/topic/chipmaker-founder-ousted?a=1", `/zh-hans/topic/${SLUG}?a=1`],
    ] as const) {
      const res = await get(q, path);
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe(to);
    }
  });

  test("with no query layer the placeholder is served, as at /", async () => {
    const res = await get(null, `/topic/${SLUG}`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("The site arrives in milestone M3.");
  });
});

// #126: the life of a wave, under the header. How it words its moments and
// its table: `core/pages/life.test.ts`.
describe("the life of a wave, issue 126", () => {
  const items = (html: string) =>
    [...html.matchAll(/<li><time datetime="[^"]+">([^<]+)<\/time> ([^<]+)</g)].map(
      (m) => `${m[1]?.replaceAll("\u00a0", " ")}: ${m[2]}`,
    );
  const tables = (html: string) => html.match(/<tbody>(.*?)<\/tbody>/)?.[1] ?? "";

  test("the board's topic: its annotations in order, a point per run, a table of days", async () => {
    const q = createFixtureReadQueries("busy");
    const m = main(await (await get(q, `/topic/${SLUG}`)).text());
    expect(items(m)).toEqual([
      "Nov 12, 18:00: became a wave",
      "Nov 12, 18:00: new summary",
      "Nov 13, 21:00: high water, 205",
      "Nov 14, 10:00: another topic merged in",
      "Nov 16, 09:00: new summary",
      "Nov 18, 09:30: summary corrected",
      "Nov 19, 14:08: new summary",
    ]);
    expect(m.replaceAll("\u00a0", " ")).toContain(
      'aria-label="Wave height from Nov 12, 18:00 to Nov 19, 14:00: 60 at the first scan, 205 at high water on Nov 13, 21:00, 196 at the last scan."',
    );
    expect(tables(m).match(/<tr>/g)).toHaveLength(8);
    expect(told(m)).toEqual([
      "196",
      "Now, Nov 19, 14:00",
      "6 sources, the latest is DEV.to top posts",
      "Board will not bring the founder back",
    ]);
  });

  test("in Chinese and Japanese", async () => {
    const q = createFixtureReadQueries("busy");
    const zh = main(await (await get(q, `/zh-hans/topic/${SLUG}`)).text());
    expect(zh).toContain(">一个浪的一生</h2>");
    expect(told(zh)).toEqual([
      "196",
      "现在，11月19日 14:00",
      "6 个来源，最近加入的是 DEV.to top posts",
      "Board will not bring the founder back",
    ]);
    expect(items(zh)[2]).toBe("11月13日 21:00: 满潮，205");
    const ja = main(await (await get(q, `/ja/topic/${SLUG}`)).text());
    expect(ja).toContain(">波の一生</h2>");
    expect(items(ja)[5]).toBe("11月18日 09:30: 要約の訂正");
  });

  test("one point: formed, its height, nothing more", async () => {
    const q = createFixtureReadQueries("busy");
    const m = main(await (await get(q, "/topic/open-weights-quarter-price")).text());
    expect(items(m)).toEqual(["Nov 19, 14:00: became a wave"]);
    expect(m).not.toContain("WaveScrub-line");
    expect(m).not.toContain("NaN");
  });

  test("a withdrawn summary and a flat topic have their moments", async () => {
    const q = createFixtureReadQueries("busy");
    const withdrawn = main(await (await get(q, "/topic/retailer-extension-recall")).text());
    expect(items(withdrawn).at(-1)).toBe("Nov 19, 12:20: summary withdrawn");
    const flat = main(await (await get(q, "/topic/chipmaker-arizona-plant-delay")).text());
    expect(items(flat)).toEqual([
      "Nov 6, 09:00: became a wave",
      "Nov 6, 09:00: new summary",
      "Nov 10, 09:00: high water, 142",
      "Nov 12, 09:00: went flat",
    ]);
  });

  test("no annotations: the forming and the peak the topic has in fields", async () => {
    const base = await topic(createFixtureReadQueries("busy"), SLUG);
    const html = await changed({ history: { ...base.history, annotations: [] } });
    expect(items(html)).toEqual(["Nov 12, 18:00: became a wave", "Nov 13, 21:00: high water, 205"]);
  });

  test("a year of hourly scans and many moments: a small drawing, a row a day", async () => {
    const start = Date.parse("2025-11-12T18:00:00+09:00");
    const iso = (h: number) => new Date(start + h * 3_600_000).toISOString();
    const html = await changed({
      formedAt: iso(0),
      history: {
        points: Array.from({ length: 8900 }, (_, h) => ({
          slot: "20251112T0900",
          at: iso(h),
          height: 100 + 90 * Math.sin(h / 50),
        })),
        annotations: Array.from({ length: 80 }, (_, i) => ({
          at: iso(i * 100),
          kind: "summary" as const,
        })),
      },
    });
    expect(items(html)).toHaveLength(82);
    expect(items(html)[0]).toBe("Nov 12, 2025, 18:00: became a wave");
    const drawn = html.match(/WaveScrub-area" d="([^"]*)"/)?.[1] ?? "";
    expect(drawn.length).toBeGreaterThan(1000);
    expect(drawn.length).toBeLessThan(20_000);
    expect(tables(html).match(/<tr>/g)).toHaveLength(372);
  });
});

describe("model and source text renders as text", () => {
  test("a headline and a short title with markup add no element and no link", async () => {
    const text = '"><a href="javascript:alert(1)">x</a><script>alert(1)</script>';
    const html = await changed({
      headlines: [{ lang: "en", text }],
      shortTitles: [{ lang: "en", text }],
    });
    const m = main(html);
    expect(m).not.toContain("<script");
    expect(m).not.toContain('href="javascript');
    const header = m.slice(0, m.indexOf('aria-labelledby="topic-life"'));
    expect([...header.matchAll(/href="([^"]+)"/g)].map((x) => x[1])).toEqual([
      "/section/infrastructure-chips",
      "/about#who",
      `/api/v1/topics/${SLUG}`,
    ]);
    expect(html.match(/<title>/g)).toHaveLength(1);
  });
});

// Who had it first, and what to read next (owner, 2026-12-22).

type Clip = TopicPage["clippings"][number];

const board03 = () => topic(createFixtureReadQueries("busy"), SLUG);
/** A section of the page, by its heading's id; empty when it is not there. */
const section = (html: string, id: string) => {
  const start = html.indexOf(`aria-labelledby="${id}"`);
  return start < 0 ? "" : html.slice(start, html.indexOf("</section>", start));
};
const rows = (html: string) =>
  [
    ...html.matchAll(
      /<li class="FirstSeen-(?:row|wave)">(?:<strong><time datetime="([^"]*)">([^<]*)<\/time><\/strong>(?:<span>([^<]*)<\/span>)?|<time [^>]*datetime="([^"]*)">([^<]*)<\/time><span class="FirstSeen-source">([^<]*)<\/span><(?:a|span) class="[^"]*"(?: href="([^"]*)")? lang="([^"]*)">([^<]*)<\/(?:a|span)>(?:<span class="FirstSeen-count">([^<]*)<\/span>)?)<\/li>/g,
    ),
  ].map((m) => ({
    wave: m[2]?.replaceAll("\u00a0", " "),
    early: m[3],
    at: m[4] ?? m[1] ?? "",
    time: m[5]?.replaceAll("\u00a0", " "),
    name: m[6],
    href: m[7],
    lang: m[8],
    title: m[9],
    count: m[10],
  }));
/** Splits the list into what the page shows and what the button opens. */
const lists = (html: string) => {
  const whole = section(html, "first-seen");
  const cut = whole.indexOf("<details");
  return cut < 0
    ? { shown: rows(whole), rest: [] }
    : { shown: rows(whole.slice(0, cut)), rest: rows(whole.slice(cut)) };
};
const seeAll = (html: string) => /<span class="FirstSeen-more">([^<]*)</.exec(html)?.[1];
const inOrder = (times: string[]) =>
  times.every((t, k) => k === 0 || Date.parse(times[k - 1] ?? "") <= Date.parse(t));
/** `n` echoes from `sources` sources, newest first, the earliest at `start`. */
function echoes(n: number, sources: number, base: Clip): Clip[] {
  const start = Date.parse("2026-11-12T16:40:00+09:00");
  return Array.from({ length: n }, (_, k) => ({
    ...base,
    id: `e${k}`,
    groupId: `g${k % sources}`,
    groupName: `Source ${k % sources}`,
    url: `https://e.example/${k}`,
    firstSeenAt: new Date(start + k * 60_000).toISOString(),
  })).reverse();
}
async function clip(): Promise<Clip> {
  const first = (await board03()).clippings[0];
  if (first === undefined) throw new Error("no clippings");
  return first;
}

describe("who had it first", () => {
  test("a row a source in the order they came, the wave between them, the day only where it changes", async () => {
    const { shown, rest } = lists(await changed({}));
    expect(shown.map((r) => [r.time ?? r.wave, r.name, r.count])).toEqual([
      ["Nov 12, 16:40", "Hacker News front page and Show HN", "9 reports"],
      ["17:05", "Bluesky key accounts", "6 reports"],
      ["18:00: it became a wave.", undefined, undefined],
      ["19:30", "Tech media and independent authors", "7 reports"],
      ["20:10", "Google News, tech and AI topics", "4 reports"],
      ["21:00", "Lobsters hottest", "3 reports"],
      ["Nov 19, 13:40", "DEV.to top posts", "2 reports"],
    ]);
    expect(inOrder(shown.map((r) => r.at))).toBe(true);
    expect(rest).toHaveLength(25);
    expect(inOrder(rest.map((r) => r.at))).toBe(true);
    expect(rest.some((r) => r.count !== undefined)).toBe(false);
  });

  test("every echo is there once, in its source's own words, with its own address", async () => {
    const page = await board03();
    const { shown, rest } = lists(await changed({}));
    const row = (href?: string, title?: string) => `${href} ${title}`;
    expect(
      [...shown, ...rest]
        .filter((r) => r.wave === undefined)
        .map((r) => row(r.href, r.title))
        .sort(),
    ).toEqual(page.clippings.map((c) => row(c.url, c.title.text.replaceAll('"', "&quot;"))).sort());
  });

  test("how long before the mainstream press, when it was; nothing when it was not or is not known", async () => {
    const early = async (toMedia: number | null) => {
      const { leadTime } = await board03();
      const html = await changed({ leadTime: { ...leadTime, toMedia } });
      return lists(html).shown.find((r) => r.wave !== undefined)?.early;
    };
    expect(await early(45)).toBe("Seen 45 min before the mainstream press.");
    expect(await early(180)).toBe("Seen 3 h before the mainstream press.");
    expect(await early(3 * 24 * 60)).toBe("Seen 3 days before the mainstream press.");
    expect(await early(0)).toBeUndefined();
    expect(await early(null)).toBeUndefined();
  });

  test("in Chinese and Japanese the interface changes, the headlines do not", async () => {
    const en = lists(await changed({})).shown.map((r) => [r.lang, r.title]);
    for (const [lang, all, first] of [
      ["zh", "看全部 31 条报道", "11月12日 16:40"],
      ["ja", "31 件の報道をすべて見る", "11月12日 16:40"],
    ]) {
      const html = await changed({}, { path: `/${prefixOf(lang as Language)}/topic/${SLUG}` });
      expect(seeAll(html)).toBe(all);
      const { shown } = lists(html);
      expect(shown[0]?.time).toBe(first);
      expect(shown.map((r) => [r.lang, r.title])).toEqual(en);
    }
  });

  test("the button counts every report, the rest is closed; with one report a source there is no button", async () => {
    const html = await changed({});
    expect(seeAll(html)).toBe("See all 31 reports");
    expect(html).toContain('<details class="FirstSeen-rest"><summary');
    const base = await clip();
    expect(seeAll(await changed({ clippings: echoes(3, 3, base) }))).toBeUndefined();
    expect(seeAll(await changed({ clippings: echoes(4, 3, base) }))).toBe("See all 4 reports");
  });

  test("more sources than the rows hold: the earliest show, the others are behind the button", async () => {
    const html = await changed({ clippings: echoes(412, FIRST_SEEN_ROWS + 3, await clip()) });
    const { shown, rest } = lists(html);
    const sources = shown.filter((r) => r.wave === undefined);
    expect(sources.map((r) => r.name)).toEqual(
      Array.from({ length: FIRST_SEEN_ROWS }, (_, k) => `Source ${k}`),
    );
    expect(rest).toHaveLength(412 - FIRST_SEEN_ROWS);
    expect(seeAll(html)).toBe("See all 412 reports");
  });

  test("one report is singular; none: no section", async () => {
    const one = await changed({ sourceCount: 1, echoCount: 1, clippings: [await clip()] });
    expect(lists(one).shown[0]?.count).toBe("1 report");
    expect(told(one)[2]).toStartWith("1 source: ");
    const none = await changed({ clippings: [] });
    expect(section(none, "first-seen")).toBe("");
    expect(told(none)).toHaveLength(2);
  });

  test("markup in a title or a source's name is text", async () => {
    const text = '<img src=x onerror=alert(1)>"><script>alert(1)</script>';
    const clippings = [{ ...(await clip()), title: { lang: "en", text }, groupName: text }];
    const m = main(await changed({ sourceCount: 1, clippings }));
    expect(m).not.toContain("<script");
    expect(m).not.toContain("<img");
    expect(m).toContain("&lt;script>alert(1)&lt;/script>");
  });

  test("an address that is not a web address is not a link", async () => {
    const base = await clip();
    for (const url of ["javascript:alert(1)", "data:text/html,x", "ftp://a.example/x"]) {
      const html = await changed({ echoCount: 1, sourceCount: 1, clippings: [{ ...base, url }] });
      expect(lists(html).shown[0]).toMatchObject({ href: undefined, title: base.title.text });
      expect(html).not.toContain(`href="${url}"`);
    }
  });

  test("echoes out of order are put in order", async () => {
    const page = await board03();
    const html = await changed({ clippings: [...page.clippings].reverse() });
    expect(lists(html)).toEqual(lists(await changed({})));
  });
});

describe("read next", () => {
  const waves = (html: string) =>
    [
      ...section(html, "next-waves").matchAll(
        /<span class="NextWaves-number">(\d+)<\/span>(<svg)?.*?<a class="NextWaves-link" href="([^"]*)" lang="\w+">[^<]*<\/a><\/h3>(?:<p class="NextWaves-meta">([^<]*)<)?/g,
      ),
    ].map(([, height, chart, href, meta]) => [href, height, chart !== undefined, meta]);

  test("board 03's three, each with its height, its chart and one line", async () => {
    expect(waves(await changed({}))).toEqual([
      ["/topic/ai-lab-sued-over-agents", "181", true, expect.stringMatching(/^4 sources/)],
      ["/topic/six-banks-offline", "171", true, expect.stringMatching(/^5 sources/)],
      ["/topic/frontier-model-backlash", "144", true, "5 sources, down 18%"],
    ]);
  });

  test("links are in the page's language", async () => {
    const html = await changed({}, { path: `/zh-hans/topic/${SLUG}` });
    const links = waves(html).map(([href]) => String(href).startsWith("/zh-hans/topic/"));
    expect(links).toEqual([true, true, true]);
  });

  test("none related, or none of them up: no section", async () => {
    expect(section(await changed({ related: [] }), "next-waves")).toBe("");
    const { related } = await board03();
    const flat = related.map((r) => ({ ...r, state: "flat" as const }));
    expect(section(await changed({ related: flat }), "next-waves")).toBe("");
    const one = await changed({ related: [...flat.slice(0, 2), ...related.slice(2)] });
    expect(waves(one)).toHaveLength(1);
  });

  test("the topic itself is never listed, even when the read model relates it", async () => {
    const [other] = (await board03()).related;
    if (other === undefined) throw new Error("no related wave");
    const self = { ...other, slug: SLUG };
    const html = await changed({ related: [self, other] });
    expect(waves(html).map(([href]) => href)).toEqual([`/topic/${other.slug}`]);
    expect(section(await changed({ related: [self] }), "next-waves")).toBe("");
  });

  test("a wave the ranking does not list has neither a chart nor a line", async () => {
    const html = await changed({}, { edition: () => null });
    expect(waves(html).map(([, , chart, meta]) => [chart, meta])).toEqual(
      Array(3).fill([false, undefined]),
    );
  });
});
