import { describe, expect, setSystemTime, test } from "bun:test";
import type { Language } from "@bd/contracts";
import { RankRowSchema, type ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { prefixOf } from "../core/languages.ts";
import { localClock } from "../core/pages/clock.ts";
import { change } from "../core/pages/front.tsx";
import { createSite } from "../core/site.ts";
import { translator } from "../core/strings/index.ts";

/** Every page opens its body with the skip link to `<main id="main">` (#377). */
const SKIP_LINK = /^<a class="skip-link" href="#main">[^<]+<\/a>/;

// The site core cannot import fixtures (check-deps), so the pages it renders
// from fixture data are checked here. The pages are Preact (#271): the
// renderer writes no line breaks and escapes `<`, `&` and, in attributes, `"`.

/**
 * The front page the site serves from `q`, as HTML; `/` is English, the
 * default. The layer is the fixtures', so the site is told so, as
 * `select.ts` tells it (ADR 0021).
 */
async function front(q: ReadQueries | null, lang?: string): Promise<string> {
  const path = lang === undefined || lang === "en" ? "/" : `/${prefixOf(lang as Language)}/`;
  return (
    await createSite(() => q, { fixtures: true }).fetch(new Request(`http://x${path}`))
  ).text();
}

/** The page after its `<head>`, which holds the document's own two scripts (#272). */
const body = (html: string) => html.slice(html.indexOf("</head>"));

describe("every page uses the band", () => {
  const pages = async () => ({
    placeholder: await front(null),
    busy: await front(createFixtureReadQueries("busy")),
    fresh: await front(createFixtureReadQueries("fresh")),
  });

  test("all page content sits in bands inside the page width, after the newsstand, issue 116", async () => {
    for (const [name, html] of Object.entries(await pages())) {
      const body = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
      const outside = body
        .replace(SKIP_LINK, "")
        .replace(/^<header class="page"><div class="LandingNameplate">[\s\S]*?<\/header>/, "")
        .replace(
          /^<main class="page" id="main" tabindex="-1">(?:<section class="Newsstand"[\s\S]*?<\/section>)?(?:<section class="(?:Band|EmptyState)"[\s\S]*?<\/section>|<section class="FrontSheet"[\s\S]*?<\/section>(?=<div class="FrontBlocks">|<p><small>|<\/main>)|<section class="(?:Band|EmptyState)"[\s\S]*?<\/section>|<div class="FrontBlocks">[\s\S]*?<\/div>(?=<p><small>|<\/main>)|<p><small>[^<]*<\/small><\/p>)+<\/main>(?:<footer class="Footer">[\s\S]*<\/footer>)?$/,
          "",
        );
      expect({ name, outside }).toEqual({ name, outside: "" });
    }
  });

  test("each page has its heading and its bands, named by their rail headings", async () => {
    const { placeholder, busy, fresh } = await pages();
    expect(placeholder).toContain('<html lang="en">');
    expect(placeholder).toContain(
      '<h1 class="LandingNameplate-title"><a class="LandingNameplate-home" href="/" aria-label="Breaker Delta">',
    );
    expect(placeholder).toContain('aria-labelledby="band-scaffold"');
    expect(placeholder).toContain("2.0 scaffold. The site arrives in milestone M3.");
    // The front page is a newspaper sheet (2026-12-28), its lead the page's first heading after the masthead.
    expect(busy).toContain('<section class="FrontSheet" aria-label="Front page">');
    expect(busy).toContain('data-role="lead"><h2 class="FrontSheet-title"');
    expect(busy).not.toContain('aria-labelledby="band-front"');
    // The tide table left the site with its page (owner, 2026-12-28).
    expect(busy).not.toContain('id="band-tide"');
    expect(busy).toContain("6 independent sources, 31 echoes");
    // Before the first scan the page's content is the empty state (#137),
    // and, as the fresh set writes no summaries, the one band that says so (#90).
    expect(fresh).toContain('<h2 class="EmptyState-title">No waves yet.</h2>');
    expect(fresh.match(/class="Band"/g)).toHaveLength(1);
    expect(fresh).toContain('aria-labelledby="band-no-writer"');
  });

  test("a front page with waves says so when no summaries are written, and not otherwise (#90)", async () => {
    const busy = createFixtureReadQueries("busy");
    expect(await front(busy)).not.toContain('aria-labelledby="band-no-writer"');
    const none: ReadQueries = {
      ...busy,
      async siteMeta() {
        return { ...(await busy.siteMeta()), summariesEnabled: false };
      },
    };
    const html = await front(none);
    expect(html).toContain('<section class="FrontSheet" aria-label="Front page">');
    expect(html).toContain('<h2 id="band-no-writer" class="Band-name">No summaries</h2>');
    expect(html).toContain("This site does not write summaries.");
  });

  test("the front page holds the theme switch island; the placeholder holds no island, issues 272 and 105", async () => {
    const { placeholder, busy, fresh } = await pages();
    for (const html of [busy, fresh]) {
      expect(html).toContain(
        '</details></div><bd-island name="ThemeSwitch" props="{&quot;toDark&quot;:&quot;Switch to dark mode&quot;,&quot;toLight&quot;:&quot;Switch to light mode&quot;}"><button type="button" class="ThemeSwitch">',
      );
      // In the date strip, before the search link (#109).
      expect(html).toContain(
        '<span class="ThemeSwitch-name ThemeSwitch-to-dark">Switch to dark mode</span><span class="ThemeSwitch-name ThemeSwitch-to-light">Switch to light mode</span></button></bd-island><span class="SearchEntry">',
      );
    }
    // Its names come from the string tables (#107), so they follow the page's language.
    const zh = await front(createFixtureReadQueries("busy"), "zh");
    expect(zh).toContain(
      '<bd-island name="ThemeSwitch" props="{&quot;toDark&quot;:&quot;切换到深色模式&quot;,&quot;toLight&quot;:&quot;切换到浅色模式&quot;}"><button type="button" class="ThemeSwitch">',
    );
    expect(zh).toContain(
      '<span class="ThemeSwitch-name ThemeSwitch-to-dark">切换到深色模式</span><span class="ThemeSwitch-name ThemeSwitch-to-light">切换到浅色模式</span></button></bd-island>',
    );
    expect(placeholder).not.toContain("<bd-island");
    for (const html of [placeholder, busy]) {
      expect(html).toContain('<script type="module" src="/client/loader.js"></script>');
    }
  });
});

// The date strip (#109) stood above the masthead until 2026-12-19, and the
// edition in the masthead's row until 2026-12-20. It is the nameplate's
// dateline now (owner, 2026-12-28), on a site that has an edition.
describe("the nameplate's tools and dateline", () => {
  test("the dateline: the edition's time, the calendar with its day, the wave count; none before the first scan", async () => {
    const busy = await front(createFixtureReadQueries("busy"));
    expect(busy).toContain(
      '<p class="LandingNameplate-dateline"><span class="LandingNameplate-edition">14:00 edition</span><span class="LandingNameplate-when"><span class="LandingNameplate-calendar" aria-hidden="true"><span class="LandingNameplate-month">Nov</span><span class="LandingNameplate-day">19</span></span><time datetime="2026-11-19">Thursday, Nov 19</time></span><span class="LandingNameplate-note">16 waves up</span></p>',
    );
    const fresh = await front(createFixtureReadQueries("fresh"));
    expect(fresh).not.toContain("LandingNameplate-dateline");
    expect(fresh).toContain('<nav class="LandingNameplate-nav" aria-label="Main" data-first>');
    expect(busy).not.toContain("DateStrip");
  });

  test("the row's tools are the language menu, the theme switch and the search link in the page's language", async () => {
    const html = await front(createFixtureReadQueries("busy"), "ja");
    const at = html.indexOf('<div class="LandingNameplate-tools">');
    const tools = html.slice(at, html.indexOf("<h1", at));
    expect(tools).toStartWith('<div class="LandingNameplate-tools"><div class="LanguageMenu">');
    expect(tools).toContain('</details></div><bd-island name="ThemeSwitch"');
    expect(tools).toContain('</bd-island><span class="SearchEntry"><a class="Button');
    expect(tools).toContain('href="/ja/search"');
    expect(tools).toContain('<span class="SearchEntry-label">検索</span></a></span></div>');
  });
});

// #110: every public page opens with the same masthead, in its own language.
describe("every page has the masthead", () => {
  const masthead = (html: string) => {
    // In the page's header, after the skip link (#377) and the date strip where the page has one (#109).
    const at = html.indexOf('<div class="LandingNameplate">');
    const body = html.slice(html.indexOf("<body>") + 6).replace(SKIP_LINK, "");
    return body.startsWith('<header class="page">') && at !== -1
      ? html.slice(at, html.indexOf("</header>", at))
      : "";
  };

  test("the placeholder and every fixture set's front page, the front page marked", async () => {
    const pages = [
      await front(null),
      ...(await Promise.all(
        (["busy", "fresh", "quiet"] as const).map((s) => front(createFixtureReadQueries(s))),
      )),
    ];
    for (const html of pages) {
      const m = masthead(html);
      expect(m).toContain(
        '<h1 class="LandingNameplate-title"><a class="LandingNameplate-home" href="/" aria-label="Breaker Delta">',
      );
      expect(m).toContain('<nav class="LandingNameplate-nav" aria-label="Main"');
      expect(m).toContain(
        '<a class="LandingNameplate-link" href="/" aria-current="page">Front page</a>',
      );
      expect(m).toContain('<a class="LandingNameplate-link" href="/sources">Sources</a>');
      // Changes, Echoes and the track record were taken off the site in 2026-12.
      for (const gone of ["/changes", "/echoes", "/record"]) {
        expect(m).not.toContain(`class="LandingNameplate-link" href="${gone}"`);
      }
      // The nameplate: one navigation, the two mascots on the name.
      expect(m.match(/<nav /g)?.length).toBe(1);
      expect(m.match(/class="Mascot"/g)?.length).toBe(2);
      expect(m.match(/aria-current="page"/g)?.length).toBe(1);
      expect(html.match(/class="LandingNameplate"/g)?.length).toBe(1);
    }
  });

  test("its links and labels are in the page's language", async () => {
    const zh = masthead(await front(createFixtureReadQueries("busy"), "zh"));
    expect(zh).toContain(
      '<a class="LandingNameplate-home" href="/zh-hans/" aria-label="Breaker Delta">',
    );
    expect(zh).toContain('<nav class="LandingNameplate-nav" aria-label="主导航">');
    expect(zh).toContain(
      '<a class="LandingNameplate-link" href="/zh-hans/" aria-current="page">头版</a>',
    );
    expect(zh).toContain('<a class="LandingNameplate-link" href="/zh-hans/reports">往期</a>');
    // The ranking and the tide table are off the site (owner, 2026-12-28).
    expect(zh).not.toContain("/waves");
    expect(zh).not.toContain("/tide");
    const ja = masthead(await front(createFixtureReadQueries("busy"), "ja"));
    expect(ja).toContain('<a class="LandingNameplate-link" href="/ja/sources">ソース</a>');
  });

  // #147: the wordmark is never translated; the site's own name in the page's language opens the dateline.
  test("the Chinese and Japanese pages add the site's name in their language, in the dateline", async () => {
    const busy = createFixtureReadQueries("busy");
    expect(masthead(await front(busy, "zh"))).toContain(
      '<span class="LandingNameplate-edition">浪尖 14:00 版</span>',
    );
    expect(masthead(await front(busy, "ja"))).toContain(
      '<span class="LandingNameplate-edition">波頭 14:00 版</span>',
    );
    expect(masthead(await front(busy, "en"))).toContain(
      '<span class="LandingNameplate-edition">14:00 edition</span>',
    );
  });
});

// #111: every page ends with the footer, in the page's language. The form
// shows only when the site sends email (#81 hides it otherwise).
describe("the footer", () => {
  test("the busy set sends email, so its footer has the form; fresh and quiet do not", async () => {
    const busy = await front(createFixtureReadQueries("busy"));
    expect(busy).toContain(
      '</main><footer class="Footer"><div class="Footer-text"><div class="Footer-columns">',
    );
    expect(busy).toContain(
      '<div class="Footer-top" id="subscribe"><bd-island name="SubscribeForm"',
    );
    expect(busy).toContain('<form class="SubscribeForm-form" method="post" action="/subscribe">');
    expect(busy).toContain(">The new waves, by email.</label>");
    for (const set of ["fresh", "quiet"] as const) {
      const html = await front(createFixtureReadQueries(set));
      expect(html).toContain('</main><footer class="Footer"><div class="Footer-text">');
      expect(html).not.toContain("Footer-top");
      expect(html).not.toContain("<form");
    }
  });

  test("its text and links follow the page's language", async () => {
    const zh = await front(createFixtureReadQueries("busy"), "zh");
    expect(zh).toContain('action="/zh-hans/subscribe"');
    expect(zh).toContain(">新成的浪，用邮件寄给你。</label>");
    expect(zh).toContain('<nav class="Footer-nav" aria-label="页脚">');
    expect(zh).toContain('<a class="Footer-link" href="/zh-hans/about#height">浪高是怎么算的</a>');
    // The columns' titles, in order (owner, 2026-12-19).
    expect(
      [...zh.matchAll(/<h2 class="Footer-group-title" id="[^"]+">([^<]+)<\/h2>/g)].map((m) => m[1]),
    ).toEqual(["阅读", "订阅", "数据与开源", "关于"]);
    expect(zh).toContain('<span class="Footer-note">Breaker Delta 是开源项目。</span>');
    // Every link, column by column, in the page's language; the repository ends the third.
    const links = (html: string) =>
      [...html.matchAll(/<a class="Footer-link" href="([^"]+)"/g)].map((m) => m[1]);
    const repo = "https://github.com/daiyanze/breakerdelta";
    const all = (pre: string) => [
      `${pre}/`,
      `${pre}/reports`,
      `${pre}/sources`,
      "#subscribe",
      `${pre}/feed.xml`,
      `${pre}/about#open`,
      `${pre}/about#own`,
      repo,
      `${pre}/about`,
      `${pre}/about#height`,
      `${pre}/privacy`,
      `${pre}/terms`,
    ];
    expect(links(zh)).toEqual(all("/zh-hans"));
    const ja = await front(createFixtureReadQueries("busy"), "ja");
    expect(links(ja)).toEqual(all("/ja"));
    const en = await front(createFixtureReadQueries("busy"));
    expect(links(en)).toEqual(all(""));
    expect(en).toContain(
      '<a class="Footer-link" href="https://github.com/daiyanze/breakerdelta">GitHub</a>',
    );
  });
});

describe("the footer bar, issue 519", () => {
  test("starts with the copyright line, the year in the site's time zone", async () => {
    const q = createFixtureReadQueries("busy");
    const { timeZone } = await q.siteMeta();
    expect(timeZone).toBe("Asia/Tokyo");
    // 15:30 UTC on Dec 31 is already the new year in Tokyo.
    setSystemTime(new Date("2026-12-31T15:30:00Z"));
    try {
      for (const lang of ["en", "zh", "ja"]) {
        const html = await front(q, lang);
        expect(html).toContain(
          '<div class="Footer-notes"><span class="Footer-note">© 2027 Breaker Delta</span><span class="Footer-note">',
        );
      }
    } finally {
      setSystemTime();
    }
  });
});

describe("the line under a headline, issue 119", () => {
  // The wording of a wave's 24-hour change, as the topic page and the related
  // waves show it. The front page's tiles word theirs in `mosaic.test.ts`.
  test("no change 24 hours ago: today, yesterday or earlier", () => {
    const cases: ["today" | "yesterday" | "earlier", string, string, string][] = [
      ["today", "New today.", "今天新成。", "きょうできた波。"],
      ["yesterday", "Formed yesterday.", "昨天新成。", "きのうできた波。"],
      [
        "earlier",
        "Up again after going flat.",
        "退平后再次涌起。",
        "いったん凪いだあと、ふたたび立った波。",
      ],
    ];
    for (const [formed, en, zh, ja] of cases) {
      const row = { change24h: null };
      expect(change(row, formed, translator("en"))).toEqual({ delta: en, fading: false });
      expect(change(row, formed, translator("zh")).delta).toBe(zh);
      expect(change(row, formed, translator("ja")).delta).toBe(ja);
    }
  });

  test("a change is worded as it is shown, rounded; a rounded 0 is level and not going out", () => {
    const cases: [number, string, boolean][] = [
      [-0.3, "Level over 24 hours.", false],
      [0, "Level over 24 hours.", false],
      [0.4, "Level over 24 hours.", false],
      [-0.5, "Level over 24 hours.", false],
      [-0.6, "Down 1% in 24 hours.", true],
      [0.5, "Up 1% in 24 hours.", false],
      [-18.4, "Down 18% in 24 hours.", true],
      [62.7, "Up 63% in 24 hours.", false],
    ];
    for (const [change24h, delta, fading] of cases) {
      expect({ change24h, ...change({ change24h }, "earlier", translator("en")) }).toEqual({
        change24h,
        delta,
        fading,
      });
    }
    expect(change({ change24h: -0.3 }, "earlier", translator("zh")).delta).toBe("24 小时内持平。");
    expect(change({ change24h: -0.3 }, "earlier", translator("ja")).delta).toBe(
      "24 時間で横ばい。",
    );
  });
});

// #46: a model-written headline that holds markup renders as text. The
// pipeline refuses such text before storing it (`writesNoMarkup`); this is
// the second guard, at render.
describe("model text renders as text", () => {
  test("a headline with markup adds no element and no link", async () => {
    const base = createFixtureReadQueries("busy");
    const plain = await base.edition();
    if (plain === null) throw new Error("busy has an edition");
    const injected = [
      '<a href="javascript:alert(1)">x</a>',
      "<img src=x onerror=alert(1)>",
      "</a><script>alert(1)</script>",
      '" onmouseover="alert(1)',
    ];
    const ranking = plain.ranking.map((row, i) => ({
      ...row,
      headlines: row.headlines.map((h) => ({ ...h, text: injected[i % injected.length] ?? "" })),
    }));
    const html = await front({ ...base, edition: async () => ({ ...plain, ranking }) }, "en");
    const before = await front(base, "en");
    const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
    expect(count(html, /<a\b/g)).toBe(count(before, /<a\b/g));
    expect(body(html)).not.toContain("<script");
    expect(html).not.toContain("<img");
    const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
    // The site's own links: topics, the changes that went flat (#122), the
    // track record (#123), the echoes and the site's own ad (#124), and the
    // box's editions (#116).
    expect(main).not.toMatch(
      /href="(?!\/topic\/|#section-[a-z-]+"|#band-launches"|\/\?day=\d{4}-\d{2}-\d{2}#back-issues"|\/edition\/\d{8}T\d{4}(?:#newsstand)?"|https:\/\/|\/changes\?type=went_flat"|\/changes"|\/record"|\/echoes"|\/reports\/(?:daily|weekly|monthly)"|\/waves"|\/privacy"|\/about#own")/,
    );
    expect(html).not.toContain('" onmouseover');
    expect(html).toContain("&lt;img src=x onerror=alert(1)>");
  });
});

// #271: escaping is the renderer's. Fixture text with `<script>` and `&`, and
// an attribute with `"`, appear only in their escaped forms.
describe("the renderer escapes fixture text", () => {
  test("<script>, & and an attribute's quote appear only escaped", async () => {
    const base = createFixtureReadQueries("busy");
    const plain = await base.edition();
    if (plain === null) throw new Error("busy has an edition");
    const [first, ...rest] = plain.ranking;
    if (first === undefined) throw new Error("busy has waves");
    const marked = {
      ...first,
      headlines: first.headlines.map((h) => ({ ...h, text: 'A <script>x</script> & "b"' })),
    };
    const edition = { ...plain, ranking: [marked, ...rest] };
    const html = await front({ ...base, edition: async () => edition }, "en");
    expect(html).toContain(">A &lt;script>x&lt;/script> &amp; &quot;b&quot;</a>");
    expect(body(html)).not.toContain("<script");
    expect(html).not.toContain(" & ");
  });
});

describe("a clock time", () => {
  test("a formation time is read in the site's time zone", () => {
    expect(localClock("2026-11-19T08:00:00+09:00", "Asia/Tokyo")).toEqual({ at: "08:00", hour: 8 });
    expect(localClock("2026-11-18T23:30:00Z", "Asia/Tokyo")).toEqual({ at: "08:30", hour: 8.5 });
    expect(localClock("2026-11-19T00:45:00+09:00", "UTC")).toEqual({ at: "15:45", hour: 15.75 });
  });
});
