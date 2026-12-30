import { describe, expect, test } from "bun:test";
import type { Edition, Language, ReadQueries, SiteMeta } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { prefixOf } from "../core/languages.ts";
import { createSite } from "../core/site.ts";

async function page(q: ReadQueries, path = "/"): Promise<string> {
  return (await createSite(() => q).fetch(new Request(`http://x${path}`))).text();
}

const LANGS: readonly Language[] = ["en", "zh", "ja"];
const home = (lang: Language) => (lang === "en" ? "/" : `/${prefixOf(lang)}/`);

const main = (html: string) =>
  html.slice(
    html.indexOf('<main class="page" id="main" tabindex="-1">'),
    html.indexOf("</main>") + 7,
  );

const strip = (html: string) => {
  const at = html.search(/<(p|div) class="LandingNameplate-dateline">/);
  return at === -1 ? "" : html.slice(at, html.indexOf("<nav", at));
};

const visible = (html: string) =>
  `${strip(html)} ${main(html)}`
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const ZERO = /(?<![\d.:])0(?![\d.:])/;

const fresh = () => createFixtureReadQueries("fresh");

function quietWith(change: (e: Edition) => Edition): ReadQueries {
  const base = createFixtureReadQueries("quiet");
  return {
    ...base,
    async edition(opts) {
      const e = await base.edition(opts);
      return e === null ? null : change(e);
    },
  };
}

function stopped(lastRunAt = "2026-11-12T14:02:00+09:00"): ReadQueries {
  const base = createFixtureReadQueries("fresh");
  return {
    ...base,
    async siteMeta(): Promise<SiteMeta> {
      return { ...(await base.siteMeta()), lastRunAt, lastSlot: "20261112T0500" };
    },
  };
}

describe("before the first scan (boards 17 and 18)", () => {
  test("the page says what is missing, when the first scan runs and what to do now", async () => {
    const html = main(await page(fresh()));
    expect(html.slice(0, html.indexOf("<path"))).toBe(
      '<main class="page" id="main" tabindex="-1"><section class="EmptyState"><div class="EmptyState-body">' +
        '<h2 class="EmptyState-title">No waves yet.</h2>' +
        '<p class="EmptyState-text">A story becomes a wave when a second independent source picks it up. The first scan runs at 15:00.</p>' +
        '<a class="btn" href="/data#sources">Check the sources</a></div>' +
        '<svg class="EmptyState-sunrise" viewBox="0 0 1216 230" role="img" aria-label="A calm sea at sunrise with a small sailboat">',
    );
    expect(html.match(/<svg/g)?.length).toBe(1);
    expect(html).toContain(
      '</svg></section><section class="Band" aria-labelledby="band-no-writer">',
    );
    expect(html.endsWith("</p></div></section></main>")).toBe(true);
  });

  test("the sunrise is named in the page's language", async () => {
    const html = main(await page(fresh(), home("zh")));
    expect(html).toContain('aria-label="日出时平静的海面和一条小帆船"');
  });

  test("the next scan time is the site meta's nextRunAt in the site's time zone", async () => {
    const base = fresh();
    const later: ReadQueries = {
      ...base,
      async siteMeta() {
        return { ...(await base.siteMeta()), nextRunAt: "2026-11-19T07:45:00Z" };
      },
    };
    const html = await page(later);
    expect(main(html)).toContain("The first scan runs at 16:45.");
  });

  test("in every language: no 0, at most one button, the button in the page's language", async () => {
    for (const lang of LANGS) {
      const html = await page(fresh(), home(lang));
      expect({ lang, zero: ZERO.exec(visible(html))?.[0] ?? null }).toEqual({ lang, zero: null });
      expect({ lang, buttons: main(html).match(/class="btn"/g)?.length ?? 0 }).toEqual({
        lang,
        buttons: 1,
      });
      expect(main(html)).toContain(
        `href="${lang === "en" ? "" : `/${prefixOf(lang)}`}/data#sources"`,
      );
      expect(main(html)).toContain("15:00");
    }
  });
});

describe("a scan that found no wave", () => {
  const none = (): ReadQueries => {
    const q = quietWith((e) => ({
      ...e,
      ranking: [],
      waveCount: 0,
      formedToday: 0,
      seaState: "calm",
      tideTable: [],
      early: [],
    }));
    return {
      ...q,
      async editionList(opts) {
        const list = await q.editionList(opts);
        return list === null
          ? null
          : { ...list, slots: list.slots.map((s) => ({ ...s, waveCount: 0, top: [] })) };
      },
    };
  };

  test("the front band gives way to one honest sentence, and the dateline says so in words", async () => {
    const html = await page(none());
    expect(main(html)).toContain(
      '<section class="EmptyState"><div class="EmptyState-body"><h2 class="EmptyState-title">No waves yet.</h2>' +
        '<p class="EmptyState-text">No story in the 14:00 edition has enough independent sources yet to be a wave. The next scan runs at 14:30.</p></div></section>',
    );
    expect(main(html)).not.toContain('id="band-front"');
    expect(strip(html)).toContain('<span class="LandingNameplate-note">No waves up</span>');
    const text = visible(html);
    const at = ZERO.exec(text)?.index;
    expect(at === undefined ? null : text.slice(at - 60, at + 20)).toBeNull();
  });

  test("the bands after it are laid out as usual; the ones taken off in 2026-12 stay off", async () => {
    const html = main(await page(none()));
    for (const gone of ["band-fading", "band-verdicts", "band-classifieds"]) {
      expect(html).not.toContain(`aria-labelledby="${gone}"`);
    }
    expect(html).not.toContain('id="band-quiet"');
  });
});

describe("a quiet day (board 19)", () => {
  test("two waves: the sheet as usual and nothing about the tide", async () => {
    const html = main(await page(createFixtureReadQueries("quiet")));
    expect(html).toContain('<section class="FrontSheet" aria-label="Front page">');
    expect(html.match(/<a class="FrontSheet-link"/g)).toHaveLength(2);
    expect(html).not.toContain("FrontSheet-briefs");
    expect(html).not.toContain('aria-labelledby="band-tide"');
    expect(html).not.toContain('id="band-quiet"');
  });
});

describe("a site stopped longer than it keeps editions (issue 330)", () => {
  test("no page says nothing was scanned or that a first scan is coming; the front page says when the last scan was", async () => {
    for (const lang of LANGS) {
      for (const path of ["", "waves", "topic/no-such-topic"]) {
        const html = await page(stopped(), `${home(lang)}${path}`);
        const text = visible(html);
        for (const words of [
          "first scan",
          "has been scanned",
          "首次扫描",
          "第一次扫描",
          "初回スキャン",
          "最初のスキャン",
        ])
          expect({ lang, path, words, found: text.includes(words) }).toEqual({
            lang,
            path,
            words,
            found: false,
          });
      }
    }
    const html = await page(stopped());
    expect(main(html)).toBe(
      '<main class="page" id="main" tabindex="-1"><section class="EmptyState"><div class="EmptyState-body"><h2 class="EmptyState-title">No recent edition.</h2>' +
        '<p class="EmptyState-text">The last scan ran on Nov 12 at 14:02, and nothing newer has come in since, so there is no edition to show.</p>' +
        '<a class="btn" href="/data#sources">Check the sources</a></div></section></main>',
    );
  });

  test("the header has no edition line, and the page no 0", async () => {
    const html = await page(stopped());
    expect(html).not.toContain("LandingNameplate-dateline");
    expect(ZERO.test(visible(html))).toBe(false);
    const ja = await page(stopped(), "/ja/");
    expect(main(ja)).toContain("最後のスキャンは 11月12日 14:02 でした。");
  });
});
