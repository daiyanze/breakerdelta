import { describe, expect, test } from "bun:test";
import { BEATS } from "./beats.ts";
import { createLanding } from "./landing.ts";
import { STRINGS } from "./strings/index.ts";

const landing = createLanding({ beats: BEATS, now: () => Date.UTC(2031, 5, 1) });
const page = async (path: string) =>
  (await landing.fetch(new Request(`https://example.org${path}`))).text();
const beat = BEATS[0];

/** The boards' sample headline, in each language (ADR 0026, section 4: sample data). */
const SAMPLE_HEADLINES = [
  "Chipmaker board rules out its founder CEO",
  "芯片制造商董事会排除创始人回任 CEO 的可能",
  "半導体メーカーの取締役会、創業者のCEO復帰を否定",
];

describe("the front page: masthead and first screen (issue 484)", () => {
  for (const [path, lang] of [
    ["/", "en"],
    ["/zh-hans/", "zh"],
    ["/ja/", "ja"],
  ] as const) {
    test(`${path}: the nameplate is a header before <main>, the newspaper page the one thing in it`, async () => {
      const html = await page(path);
      const header = html.indexOf('<header class="page">');
      const main = html.indexOf('<main class="page" id="main"');
      expect(header).toBeGreaterThan(-1);
      expect(header).toBeLessThan(main);
      const head = html.slice(header, main);
      expect(head).not.toContain("<h1");
      // Breaker on the "e", Delta on the "D", and the dateline with the day.
      expect(head).toContain('data-mascot="breaker" data-pose="standing"');
      expect(head).toContain('data-mascot="delta" data-pose="napping"');
      expect(head).toContain('<time datetime="2031-06-01">');
      expect(html.slice(main)).toMatch(
        /^<main class="page" id="main" tabindex="-1"><div class="LandingFront"><h1 class="LandingFront-banner">/,
      );
      expect(html.match(/<h1/g)?.length).toBe(1);
      const text = STRINGS[lang];
      for (const key of [
        "landing.front.banner.1",
        "landing.front.banner.2",
        "landing.front.deck",
        "landing.front.article.1",
        "landing.front.note",
      ] as const) {
        expect(html).toContain(text[key].replaceAll("&", "&amp;").replaceAll("'", "&#39;"));
      }
    });
  }

  test("the first button opens the live beat, named in the page's language", async () => {
    expect(await page("/")).toContain(`href="${beat?.origin}/"`);
    expect(await page("/zh-hans/")).toContain(`href="${beat?.origin}/zh-hans/"`);
    expect(await page("/ja/")).toContain(`${beat?.name.ja}版を開く`);
  });

  test("the nameplate has no section links; its tools are the language menu and the theme switch", async () => {
    const html = await page("/zh-hans/");
    const head = html.slice(html.indexOf('<header class="page">'), html.indexOf("<main"));
    expect(head).not.toContain("Masthead-link");
    for (const href of ['href="/"', 'href="/zh-hans/"', 'href="/ja/"'])
      expect(head).toContain(href);
    // The name, in the page's language.
    expect(head).toContain('class="LandingNameplate-home" href="/zh-hans/"');
    expect(head).toContain('<bd-island name="ThemeSwitch"');
  });

  test("the index links to the docs site in the page's language (owner, 2026-12-13)", async () => {
    for (const [path, href, label] of [
      ["/", "https://docs.breakerdelta.com/", "Docs"],
      ["/zh-hans/", "https://docs.breakerdelta.com/zh-hans/", "文档"],
      ["/ja/", "https://docs.breakerdelta.com/ja/", "ドキュメント"],
    ] as const) {
      expect(await page(path)).toContain(
        `<a class="LandingFront-row-name" href="${href}">${label}</a>`,
      );
    }
  });

  test("no sample figure from the boards is written into the page", async () => {
    for (const path of ["/", "/zh-hans/", "/ja/"]) {
      const html = (await page(path)).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, " ");
      for (const sample of ["196", "181", "171"]) expect(html).not.toContain(sample);
      for (const headline of SAMPLE_HEADLINES) expect(html).not.toContain(headline);
    }
  });

  test("a list with no live beat fails at start, not as a front page that answers 404", () => {
    expect(() => createLanding({ beats: BEATS.map((b) => ({ ...b, live: false })) })).toThrow(
      "no live beat",
    );
  });
});
