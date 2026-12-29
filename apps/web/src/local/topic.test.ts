import { describe, expect, test } from "bun:test";
import type { Language } from "@bd/contracts";
import { type Edition, type ReadQueries, type TopicPage, TopicPageSchema } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { prefixOf } from "../core/languages.ts";
import { STORY_FIRST, STORY_REPORTS, STORY_SOURCES } from "../core/pages/story.ts";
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
/** The rail's facts, in order. */
const facts = (html: string) =>
  [...html.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map((x) => [x[1], x[2]]);

describe("the topic page", () => {
  test("in this order: the section's line, the headline, its deck; the text and the reports beside the rail; the stories beside it", async () => {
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
    // The newspaper's story page (owner's prototype, 2026-12-28): the section with its page, and the way back.
    expect(m).toContain(
      '<p class="StorySheet-kicker"><a class="StorySheet-section" href="/section/infrastructure-chips">Page 7, Infrastructure and chips</a><a class="StorySheet-section" href="/">Back to the front page</a></p>',
    );
    // The summary's first sentence is the deck; the text starts after it.
    const deck = /<p class="StorySheet-deck" lang="en">([^<]+)<\/p>/.exec(m)?.[1] ?? "";
    const text = /<p class="TopicHeader-body" lang="en">([^<]+)<\/p>/.exec(m)?.[1] ?? "";
    expect(deck).toEndWith(".");
    expect(text).not.toBe("");
    expect(text).not.toContain(deck);
    expect(m).toContain('<p class="StorySheet-byline">6 independent sources, 31 echoes</p>');
    expect(m).toContain(
      '<div class="StorySheet-main"><section class="TopicHeader" aria-labelledby="topic-title" data-sheet>',
    );
    // The rail: what the read model says of the wave.
    expect(facts(m)).toEqual([
      ["Height now", "196"],
      ["High water", "205, Nov 13"],
      ["Became a wave", "Nov 12"],
      ["From first report to wave", "1 h"],
      ["Ahead of the mainstream press", "3 h"],
    ]);
    expect([...m.matchAll(/aria-labelledby="([^"]+)"/g)].map((x) => x[1])).toEqual([
      "topic-title",
      "topic-title",
      "topic-title-reports",
    ]);
    // The rail's blocks, then the reports, in the page's order.
    expect(
      [...m.matchAll(/<h2 class="StorySheet-name"[^>]*>([^<]+)<\/h2>/g)].map((x) => x[1]),
    ).toEqual([
      "From the sources",
      "Wave height",
      "The wave in figures",
      "Who reported first",
      "Where the echoes came from",
      "Also in this section",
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
    for (const [path, lang, reports, first] of [
      ["zh-hans", "zh", "各方报道", "谁先报道"],
      ["ja", "ja", "各社の報道", "最初に報じたのは"],
    ] as const) {
      const m = main(await (await get(q, `/${path}/topic/${SLUG}`)).text());
      expect(m).toMatch(new RegExp(`<h1 [^>]*lang="${lang}">`));
      expect(m).toContain(`<p class="TopicHeader-body" lang="${lang}">`);
      expect(m).toContain(`id="topic-title-reports">${reports}</h2>`);
      expect(m).toContain(`<h2 class="StorySheet-name">${first}</h2>`);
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
    expect(facts(main(await res.text()))[0]).toEqual([
      "Height now",
      String(Math.round(page.height)),
    ]);
  });

  test("a flat topic (issue 151): a line under the headline, and no height now", async () => {
    const q = createFixtureReadQueries("busy");
    const m = main(await (await get(q, "/topic/chipmaker-arizona-plant-delay")).text());
    expect(m).toContain(
      '<div class="TopicHeader-words"><p class="TopicHeader-note">This wave went flat on Nov 12.</p>',
    );
    // No category in the latest edition: no section line; flat: no height now.
    expect(m).toContain(
      '<p class="StorySheet-kicker"><span></span><a class="StorySheet-section" href="/">',
    );
    expect(m).not.toContain("<dt>Height now</dt>");
    expect(facts(m)[0]?.[0]).toBe("High water");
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
      for (const id of ["topic-title", "topic-title-reports"]) {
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
    const header = m.slice(0, m.indexOf('class="StorySheet-wire"'));
    expect([...header.matchAll(/href="([^"]+)"/g)].map((x) => x[1])).toEqual([
      "/section/infrastructure-chips",
      "/",
      "/about#who",
      `/api/v1/topics/${SLUG}`,
    ]);
    expect(html.match(/<title>/g)).toHaveLength(1);
  });
});

// What each source wrote, and the rail (owner's prototype, 2026-12-28).

type Clip = TopicPage["clippings"][number];

const board03 = () => topic(createFixtureReadQueries("busy"), SLUG);
/** The reports' section; empty when it is not there. */
const wire = (html: string) => {
  const start = html.indexOf('<section class="StorySheet-wire"');
  return start < 0 ? "" : html.slice(start, html.indexOf("</aside>", start));
};
const rows = (html: string) =>
  [
    ...html.matchAll(
      /<li class="StorySheet-report"><span class="StorySheet-time">([^<]*)<\/span><span class="StorySheet-source">([^<]*)(?:<span class="StorySheet-tag">([^<]*)<\/span>)?<\/span><span class="StorySheet-words" lang="([^"]*)">(?:<a class="StorySheet-report-link" href="([^"]*)">)?([^<]*)(?:<\/a>)?<\/span><\/li>/g,
    ),
  ].map((m) => ({ time: m[1], name: m[2], tag: m[3], lang: m[4], href: m[5], title: m[6] }));
/** Splits the list into what the page shows and what the button opens. */
const lists = (html: string) => {
  const whole = wire(html).slice(0, wire(html).indexOf("</section></div>") + 1 || undefined);
  const cut = whole.indexOf("<details");
  return cut < 0
    ? { shown: rows(whole), rest: [] }
    : { shown: rows(whole.slice(0, cut)), rest: rows(whole.slice(cut)) };
};
const seeAll = (html: string) => /<summary class="StorySheet-all">([^<]*)</.exec(html)?.[1];
/** A block of the rail by its name: its rows as text. */
const block = (html: string, name: string) => {
  const start = html.indexOf(`<h2 class="StorySheet-name">${name}</h2>`);
  if (start < 0) return null;
  const part = html.slice(start, html.indexOf("</section>", start));
  return [...part.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) =>
    (m[1] ?? "")
      .replace(/<svg.*?<\/svg>/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
};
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

describe("what each source wrote", () => {
  test("every report by day in the order they came, the earliest tagged; the first screen, then the rest", async () => {
    const html = await changed({});
    const { shown, rest } = lists(html);
    expect(shown).toHaveLength(STORY_REPORTS);
    expect(rest).toHaveLength(31 - STORY_REPORTS);
    expect(shown[0]).toMatchObject({
      time: "16:40",
      name: "Hacker News front page and Show HN",
      tag: "First",
    });
    expect([...shown, ...rest].filter((r) => r.tag !== undefined)).toHaveLength(1);
    expect(/<h3 class="StorySheet-date">([^<]*)</.exec(html)?.[1]).toBe("Thursday, Nov 12");
  });

  test("every echo is there once, in its source's own words, with its own address", async () => {
    const page = await board03();
    const { shown, rest } = lists(await changed({}));
    const row = (href?: string, title?: string) => `${href} ${title}`;
    expect([...shown, ...rest].map((r) => row(r.href, r.title)).sort()).toEqual(
      page.clippings.map((c) => row(c.url, c.title.text)).sort(),
    );
  });

  test("in Chinese and Japanese the interface changes, the headlines do not", async () => {
    const en = lists(await changed({})).shown.map((r) => [r.lang, r.title]);
    for (const [lang, all, tag] of [
      ["zh", "看全部 31 条报道", "最早"],
      ["ja", "31 件の報道をすべて見る", "最初"],
    ]) {
      const html = await changed({}, { path: `/${prefixOf(lang as Language)}/topic/${SLUG}` });
      expect(seeAll(html)).toBe(all);
      const { shown } = lists(html);
      expect(shown[0]?.tag).toBe(tag);
      expect(shown.map((r) => [r.lang, r.title])).toEqual(en);
    }
  });

  test("the button counts every report and the rest is closed; a short list has no button", async () => {
    const html = await changed({});
    expect(seeAll(html)).toBe("See all 31 reports");
    expect(html).toContain('<details class="StorySheet-rest"><summary');
    const base = await clip();
    expect(seeAll(await changed({ clippings: echoes(STORY_REPORTS, 3, base) }))).toBeUndefined();
    const more = await changed({ clippings: echoes(STORY_REPORTS + 1, 3, base) });
    expect(seeAll(more)).toBe(`See all ${STORY_REPORTS + 1} reports`);
    expect(lists(more).rest).toHaveLength(1);
  });

  test("none: no section", async () => {
    expect(wire(await changed({ clippings: [] }))).toBe("");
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

describe("the rail", () => {
  test("who reported first: the earliest sources in order, the first with its time, the others with how much later", async () => {
    expect(block(await changed({}), "Who reported first")).toEqual([
      "Hacker News front page and Show HN Nov 12 at 16:40",
      "Bluesky key accounts 25 min later",
      "Tech media and independent authors 3 h later",
      "Google News, tech and AI topics 4 h later",
      "Lobsters hottest 4 h later",
      "DEV.to top posts 7 days later",
    ]);
    const many = await changed({ clippings: echoes(40, STORY_FIRST + 3, await clip()) });
    expect(block(many, "Who reported first")).toHaveLength(STORY_FIRST);
    // One source: nobody was first.
    const one = await changed({ sourceCount: 1, clippings: echoes(3, 1, await clip()) });
    expect(block(one, "Who reported first")).toBeNull();
  });

  test("where the echoes came from: a bar a source, the most first, the others as one row", async () => {
    expect(block(await changed({}), "Where the echoes came from")).toEqual([
      "Hacker News front page and Show HN 9",
      "Tech media and independent authors 7",
      "Bluesky key accounts 6",
      "Google News, tech and AI topics 4",
      "Lobsters hottest 3",
      "DEV.to top posts 2",
    ]);
    const n = STORY_SOURCES + 3;
    const many = block(
      await changed({ clippings: echoes(n * 2, n, await clip()) }),
      "Where the echoes came from",
    );
    expect(many).toHaveLength(STORY_SOURCES + 1);
    expect(many?.at(-1)).toBe("Others 6");
  });

  test("the wave's height over its life, its echoes under the same span, and the span's days", async () => {
    const html = await changed({});
    const page = await board03();
    expect(html).toContain('<svg class="StorySheet-chart" viewBox="0 0 320 134"');
    expect(html.match(/<rect class="StorySheet-chart-echo"/g)?.length).toBeLessThanOrEqual(
      page.clippings.length,
    );
    expect(html).toMatch(
      /<p class="StorySheet-span"><span>Nov \d+<\/span><span>Nov 19<\/span><\/p>/,
    );
    // One point is no line.
    const point = page.history.points.slice(-1);
    expect(await changed({ history: { ...page.history, points: point } })).not.toContain(
      "StorySheet-chart",
    );
  });

  test("the section's other stories and the stories beside this one, in the page's language", async () => {
    const edition = await createFixtureReadQueries("busy").edition();
    const ranking = edition?.ranking ?? [];
    const at = ranking.findIndex((row) => row.slug === SLUG);
    const category = ranking[at]?.category;
    const others = ranking.filter((row) => row.category === category && row.slug !== SLUG);
    const html = await changed({}, { path: `/zh-hans/topic/${SLUG}` });
    expect(
      [...html.matchAll(/<a class="StorySheet-same-link" href="([^"]*)"/g)].map((m) => m[1]),
    ).toEqual(others.slice(0, 5).map((row) => `/zh-hans/topic/${row.slug}`));
    expect(
      [...html.matchAll(/<a class="StorySheet-step" href="([^"]*)"/g)].map((m) => m[1]),
    ).toEqual(
      [ranking[at - 1], ranking[at + 1]].flatMap((row) =>
        row === undefined ? [] : [`/zh-hans/topic/${row.slug}`],
      ),
    );
    // A wave the latest edition does not list has neither.
    const off = await changed({}, { edition: () => null });
    expect(off).not.toContain("StorySheet-same");
    expect(off).not.toContain("StorySheet-pager");
  });
});
