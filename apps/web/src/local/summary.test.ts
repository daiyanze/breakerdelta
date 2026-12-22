import { describe, expect, test } from "bun:test";
import {
  type Language,
  type ReadQueries,
  type SiteMeta,
  type TopicPage,
  TopicPageSchema,
  UNVERIFIED_WORDING,
} from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { prefixOf } from "../core/languages.ts";
import { createSite } from "../core/site.ts";

// #127: the summary under the topic page's headline, from the read contracts. The site
// core cannot import fixtures (check-deps), so it is checked here.

const BOARD = "chipmaker-board-founder-ceo";
const UNVERIFIED = "ai-lab-sued-over-agents";
const UNREAD = "six-banks-offline";
const WITHDRAWN = "retailer-extension-recall";
const NONE = "open-weights-quarter-price";
const LANGS: readonly Language[] = ["en", "zh", "ja"];
const MODEL_LINE = 'class="TopicHeader-who"';

const busy = createFixtureReadQueries("busy");
const prefix = (lang: Language) => (lang === "en" ? "" : `/${prefixOf(lang)}`);

async function page(q: ReadQueries, slug: string, lang: Language = "en"): Promise<string> {
  const site = createSite(() => q);
  const res = await site.fetch(new Request(`http://x${prefix(lang)}/topic/${slug}`));
  expect(res.status).toBe(200);
  return res.text();
}

async function topic(slug: string): Promise<TopicPage> {
  const lookup = await busy.topic(slug);
  if (lookup?.kind !== "topic") throw new Error(`no topic ${slug}`);
  return lookup.topic;
}

/** The page of `slug` with `change` made to its topic and `meta` to the site. */
async function changed(
  slug: string,
  change: Partial<TopicPage>,
  opts: { lang?: Language; meta?: Partial<SiteMeta> } = {},
): Promise<string> {
  const t = TopicPageSchema.parse({ ...(await topic(slug)), ...change });
  const q: ReadQueries = {
    ...busy,
    topic: async () => ({ kind: "topic", topic: t }),
    siteMeta: async () => ({ ...(await busy.siteMeta()), ...opts.meta }),
  };
  return page(q, slug, opts.lang);
}

/** The top of a page: its headline, the summary under it, the actions. */
function section(html: string): string {
  const from = html.indexOf('<section class="TopicHeader"');
  return html.slice(from, html.indexOf("</section>", from));
}
const published = async (slug: string) => {
  const { summary } = await topic(slug);
  if (summary.status !== "published") throw new Error(slug);
  return summary;
};
/** The list of who had it first, which holds every echo of the topic. */
const reports = (html: string) => {
  const from = html.indexOf('<section class="FirstSeen"');
  expect(from).toBeGreaterThan(html.indexOf('<section class="TopicHeader"'));
  return html.slice(from, html.indexOf("</section>", from));
};
const echoLinks = (html: string) =>
  [...reports(html).matchAll(/<a class="FirstSeen-title FirstSeen-link" href="([^"]+)"/g)].map(
    (m) => m[1],
  );

describe("a model-written summary", () => {
  test("always has the line that says a model wrote it, in every language of every set", async () => {
    let summaries = 0;
    for (const set of ["busy", "quiet"] as const) {
      const q = createFixtureReadQueries(set);
      const { languages } = await q.siteMeta();
      for (const row of (await q.edition())?.ranking ?? []) {
        const found = await q.topic(row.slug);
        if (found?.kind !== "topic" || found.topic.summary.status !== "published") continue;
        for (const lang of languages) {
          const s = section(await page(q, row.slug, lang));
          expect(s.indexOf(MODEL_LINE)).toBeGreaterThan(s.indexOf("TopicHeader-body"));
          expect(s).toContain(`href="${prefix(lang)}/about#who"`);
          summaries++;
        }
      }
    }
    expect(summaries).toBeGreaterThan(6);
  });

  test("the board's: the summary, then who wrote it, which version and when, in the page's language", async () => {
    const s = section(await page(busy, BOARD));
    const en = (await published(BOARD)).texts[0];
    expect(s).toContain(`<p class="TopicHeader-body" lang="en">${en?.body}</p>`);
    expect(s).toContain(">Written by AI, version 3, Nov 19 at 14:08</a>");
    const zh = section(await page(busy, BOARD, "zh"));
    expect(zh).toContain('lang="zh">据两家媒体');
    expect(zh).toContain(">AI 撰写，第 3 版，11月19日 14:08</a>");
    const ja = section(await page(busy, BOARD, "ja"));
    expect(ja).toContain('lang="ja">大手半導体');
    expect(ja).toContain(">AI が作成、第 3 版、11月19日 14:08</a>");
  });

  test("with no text in the page's language, the default language's, marked as such", async () => {
    const summary = await published(BOARD);
    const texts = summary.texts.filter((x) => x.lang !== "zh");
    const s = section(await changed(BOARD, { summary: { ...summary, texts } }, { lang: "zh" }));
    expect(s).toMatch(/TopicHeader-body" lang="en">The board/);
    const only = summary.texts.filter((x) => x.lang === "ja");
    const j = section(await changed(BOARD, { summary: { ...summary, texts: only } }));
    expect(j).toMatch(/TopicHeader-body" lang="ja"/);
  });

  test("markup in the model's text, a reason or a correction is text", async () => {
    const evil = '"><script>alert(1)</script><a href="javascript:x">y</a>';
    const summary = await published(BOARD);
    const t = await topic(BOARD);
    const text = [{ lang: "en" as const, text: evil }];
    const s = section(
      await changed(BOARD, {
        summary: { ...summary, reason: text, texts: [{ lang: "en", title: evil, body: evil }] },
        corrections: t.corrections.map((c) => ({ ...c, texts: text })),
        earlierVersions: t.earlierVersions.map((v) => ({ ...v, reason: text })),
      }),
    );
    expect(s).not.toContain("<script");
    expect(s).not.toContain('href="javascript');
    expect([...s.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([
      "/about#who",
      `/api/v1/topics/${BOARD}`,
    ]);
  });
});

describe("corrections and earlier versions", () => {
  test("a correction stands under the summary, in the page's language, with its time", async () => {
    const s = section(await page(busy, BOARD));
    const notice = s.indexOf(
      '<p class="TopicHeader-correction"><strong>Correction, Nov 18 at 09:30:',
    );
    expect(notice).toBeGreaterThan(s.indexOf("TopicHeader-body"));
    expect(s).toContain("“more than 180,000”.</span></p>");
    expect(section(await page(busy, BOARD, "ja"))).toContain(
      "<strong>11月18日 09:30 訂正：</strong>",
    );
  });

  test("the newest correction comes first", async () => {
    const one = { version: 1, texts: [{ lang: "en" as const, text: "x" }] };
    const s = section(
      await changed(BOARD, {
        corrections: [
          { ...one, id: "a", at: "2026-11-17T10:00:00+09:00" },
          { ...one, id: "b", at: "2026-11-18T01:00:00Z" },
        ],
      }),
    );
    expect(s.indexOf("Nov 18 at 10:00")).toBeLessThan(s.indexOf("Nov 17 at 10:00"));
  });

  test("a first version can be corrected too, and has no list of versions", async () => {
    const s = section(await page(busy, UNREAD));
    expect(s).toContain("Correction, Nov 19 at 12:10:");
    expect(s).toContain("Written by AI, version 1, Nov 19 at 10:06");
    expect(s).not.toContain("<details");
  });

  test("the versions are folded, this one first, in a <details> that needs no script", async () => {
    const s = section(await page(busy, BOARD));
    expect(s).toContain(
      '<details class="TopicHeader-earlier"><summary class="TopicHeader-toggle">Earlier versions (2)</summary><ol class="TopicHeader-versions"><li>Version 3, Nov 19 at 14:08. <span lang="en">A sixth independent source arrived.</span></li><li>Version 2, Nov 16 at 09:00. <span lang="en">Five new echoes.</span> Corrected once.</li><li>Version 1, Nov 12 at 18:00. <span lang="en">Written when the wave formed.</span></li></ol></details>',
    );
    const t = await topic(BOARD);
    const twice = t.earlierVersions.map((v) => ({ ...v, corrections: 2 }));
    expect(await changed(BOARD, { earlierVersions: twice })).toContain("Corrected 2 times.");
  });
});

describe("what to know before reading", () => {
  test("an unverified summary says so, and why in neutral words, before the summary", async () => {
    const words = {
      en: "We could not confirm this with enough first-hand sources.",
      zh: "尚未经足够的第一手来源证实。",
      "zh-Hant": "尚未經足夠的第一手來源證實。",
      ja: "十分な数の一次情報源による確認が取れていません。",
    };
    for (const lang of LANGS) {
      const s = section(await page(busy, UNVERIFIED, lang));
      const caution = s.indexOf(
        `<p class="TopicHeader-caution" data-kind="unverified"><strong>${UNVERIFIED_WORDING[lang].label}</strong> ${words[lang]}</p>`,
      );
      expect(caution).toBeGreaterThan(-1);
      expect(s.indexOf("TopicHeader-body")).toBeGreaterThan(caution);
      // `UNVERIFIED_WORDING`: "Nothing may show this note until …".
      expect(s).not.toContain(UNVERIFIED_WORDING[lang].note.split("{min}")[1] as string);
      expect(s).not.toContain("{min}");
    }
  });

  test("a summary written without the source text says so and what it rests on", async () => {
    for (const [lang, label, basis] of [
      ["en", "Source text not read", "their articles were not read."],
      ["zh", "未读原文", "没有读原文。"],
      ["ja", "原文未読", "記事本文は読んでいません。"],
    ] as const) {
      const s = section(await page(busy, UNREAD, lang));
      const from = s.indexOf(`data-kind="unread"><strong>${label}</strong>`);
      expect(from).toBeGreaterThan(-1);
      const body = s.indexOf("TopicHeader-body");
      expect(s.slice(from, body)).toContain(basis);
    }
  });

  test("both: unverified first whatever the data's order; none: no such line", async () => {
    const summary = await published(BOARD);
    const both = section(
      await changed(BOARD, {
        summary: { ...summary, labels: ["source_text_not_read", "unverified"] },
      }),
    );
    const un = both.indexOf('data-kind="unverified"');
    expect(un).toBeGreaterThan(-1);
    expect(both.indexOf('data-kind="unread"')).toBeGreaterThan(un);
    expect(section(await page(busy, BOARD))).not.toContain("TopicHeader-caution");
  });

  test("names or figures not in the sources (issue 659): its own reason, not the first-hand one", async () => {
    const summary = await published(BOARD);
    const facts = section(
      await changed(BOARD, { summary: { ...summary, labels: ["unverified", "facts_not_found"] } }),
    );
    expect(facts).toContain('data-kind="unverified"');
    expect(facts).toContain("Some names or figures in this summary were not found in its sources.");
    expect(facts).not.toContain("enough first-hand sources");
    const firstHand = section(
      await changed(BOARD, { summary: { ...summary, labels: ["unverified"] } }),
    );
    expect(firstHand).toContain("enough first-hand sources");
    expect(firstHand).not.toContain("were not found in its sources");
  });
});

/** Words only the model wrote, planted wherever the read contracts could hold them. */
const MARK = "Zebrafish";
const planted = (lang: Language = "en") => [{ lang, text: `${MARK} headline` }];

describe("a withdrawn summary", () => {
  test("is not shown: the note with its time and reason stays, and the echo list", async () => {
    const t = await topic(WITHDRAWN);
    for (const lang of LANGS) {
      const html = await page(busy, WITHDRAWN, lang);
      const s = section(html);
      expect(s).toContain('<p class="TopicHeader-notice" data-kind="withdrawn">');
      for (const gone of ["TopicHeader-body", "TopicHeader-by", "<details"]) {
        expect(s).not.toContain(gone);
      }
      expect([...echoLinks(html)].sort()).toEqual(t.clippings.map((c) => c.url).sort());
      for (const c of t.clippings)
        expect(reports(html)).toContain(`lang="${c.title.lang}">${c.title.text}<`);
    }
    expect(section(await page(busy, WITHDRAWN))).toContain(
      '<strong>We withdrew this summary on Nov 19 at 12:20.</strong> <span lang="en">It named the wrong company.',
    );
  });

  test("leaves no model-written word anywhere in the page: title, head, attributes, lists", async () => {
    const t = await topic(BOARD);
    const summary = (await topic(WITHDRAWN)).summary;
    expect(summary.status).toBe("withdrawn");
    for (const lang of LANGS) {
      const html = await changed(
        BOARD,
        {
          summary,
          headlines: LANGS.map((l) => planted(l)[0] as { lang: Language; text: string }),
          shortTitles: LANGS.map((l) => planted(l)[0] as { lang: Language; text: string }),
          corrections: t.corrections.map((c) => ({ ...c, texts: planted() })),
          earlierVersions: t.earlierVersions.map((v) => ({ ...v, reason: planted() })),
        },
        { lang },
      );
      expect(html).not.toContain(MARK);
      expect(html).toContain(`<title>${t.sourceHeadline.text} · `);
      expect(html).toMatch(new RegExp(`<h1 [^>]*lang="en">${t.sourceHeadline.text}</h1>`));
      expect(html.match(/withdrew|撤回/g)?.length).toBe(1);
    }
    // The same plants show while the summary is published, so the test reads them.
    const html = await changed(BOARD, { headlines: planted(), shortTitles: planted() });
    expect(html).toContain(`<title>${MARK} headline`);
  });
});

describe("the life of the wave", () => {
  test("names each moment in the site's own words, with no summary text, withdrawn or none", async () => {
    const t = await topic(BOARD);
    const kinds = ["formed", "summary", "correction", "withdrawn", "merged", "went_flat", "peak"];
    const annotations = kinds.map((kind, i) => ({
      at: `2026-11-1${i + 2}T09:00:00+09:00`,
      kind: kind as TopicPage["history"]["annotations"][number]["kind"],
    }));
    const life = (html: string) => {
      const from = html.indexOf('<section class="WaveLife"');
      expect(from).toBeGreaterThan(-1);
      return html.slice(from, html.indexOf("</section>", from));
    };
    for (const slug of [WITHDRAWN, NONE]) {
      const { summary } = await topic(slug);
      const history = { ...t.history, annotations };
      const bare = { summary, history, headlines: [], shortTitles: [], corrections: [] };
      for (const lang of LANGS) {
        const full = await changed(
          BOARD,
          {
            ...bare,
            headlines: planted(lang),
            shortTitles: planted(lang),
            corrections: t.corrections.map((c) => ({ ...c, texts: planted(lang) })),
            earlierVersions: t.earlierVersions.map((v) => ({ ...v, reason: planted(lang) })),
            mergedFrom: t.mergedFrom.map((m) => ({ ...m, shortTitles: planted(lang) })),
          },
          { lang },
        );
        expect(full).not.toContain(MARK);
        // The chart is the same whatever the model wrote.
        expect(life(full)).toBe(life(await changed(BOARD, bare, { lang })));
      }
      const en = life(await changed(BOARD, bare));
      for (const what of ["new summary", "summary corrected", "summary withdrawn"]) {
        expect(en).toContain(what);
      }
    }
  });
});

describe("the reports and the waves to read next", () => {
  const OTHER = "Pangolin headline";
  /** A topic whose every field the model writes is planted, in a state of its summary. */
  async function plant(state: string, lang: Language) {
    const t = await topic(BOARD);
    const { summary } = await topic(state);
    const mine = planted(lang);
    const other = [{ lang, text: OTHER }];
    const full = {
      summary,
      headlines: mine,
      shortTitles: mine,
      corrections: t.corrections.map((c) => ({ ...c, texts: mine })),
      earlierVersions: t.earlierVersions.map((v) => ({ ...v, reason: mine })),
      mergedFrom: t.mergedFrom.map((m) => ({ ...m, shortTitles: mine })),
      clippings: t.clippings.map((c) => ({
        ...c,
        wave: { slug: t.slug, shortTitles: mine, height: t.height },
      })),
      related: t.related.map((r) => ({ ...r, headlines: other, shortTitles: other })),
    };
    return { t, html: await changed(BOARD, full, { lang }) };
  }

  test("withdrawn: no model-written word of the topic", async () => {
    for (const lang of LANGS) {
      const { t, html } = await plant(WITHDRAWN, lang);
      expect(html).not.toContain(MARK);
      // Another topic's headline is its own: the contract says nothing of its summary.
      expect(html.split(OTHER)).toHaveLength(t.related.length + 1);
      expect([...echoLinks(html)].sort()).toEqual(t.clippings.map((c) => c.url).sort());
    }
  });

  test("no summary yet: no model-written word at all; related waves by their source's headline", async () => {
    for (const lang of LANGS) {
      const { t, html } = await plant(NONE, lang);
      for (const word of [MARK, OTHER]) expect(html).not.toContain(word);
      for (const r of t.related) {
        expect(html).toContain(`lang="${r.sourceHeadline.lang}">${r.sourceHeadline.text}</a>`);
      }
      expect([...echoLinks(html)].sort()).toEqual(t.clippings.map((c) => c.url).sort());
    }
  });

  test("published: the summary's plants show, so the two tests above read them", async () => {
    for (const lang of LANGS) {
      const { t, html } = await plant(BOARD, lang);
      expect(html).toContain(`${MARK} headline`);
      expect(html.split(OTHER)).toHaveLength(t.related.length + 1);
    }
  });
});

describe("a wave with no summary", () => {
  test("shows the note and the echo list only", async () => {
    const t = await topic(NONE);
    for (const lang of LANGS) {
      const html = await page(busy, NONE, lang);
      const s = section(html);
      expect(s).toContain('data-kind="none"');
      for (const gone of ["TopicHeader-body", "TopicHeader-by", "<details"]) {
        expect(s).not.toContain(gone);
      }
      expect([...echoLinks(html)].sort()).toEqual(t.clippings.map((c) => c.url).sort());
      for (const c of t.clippings)
        expect(reports(html)).toContain(`lang="${c.title.lang}">${c.title.text}<`);
    }
  });

  test("has no model-written text, even when the topic carries a headline from somewhere", async () => {
    const html = await changed(NONE, { headlines: planted(), shortTitles: planted() });
    expect(html).not.toContain(MARK);
  });

  test("says when it became a wave and when the summary is due, if it is", async () => {
    const at = "2026-11-19T15:00:00+09:00";
    const none = (reason: "pending" | "no_writer" | "failed_checks", expectedAt: string | null) =>
      changed(NONE, { summary: { status: "none", reason, expectedAt } });
    for (const reason of ["pending", "failed_checks"] as const) {
      expect(section(await none(reason, at))).toMatch(
        /<strong>No summary yet\.<\/strong> <span lang="en">This became a wave on Nov \d+ at \d\d:\d\d\. The summary is written on the next run, about Nov 19 at 15:00\.<\/span>/,
      );
      const open = section(await none(reason, null));
      expect(open).toContain("This became a wave on");
      expect(open).not.toContain("next run");
    }
    expect(section(await none("no_writer", null))).toContain(
      '<strong>This site does not write summaries.</strong> <span lang="en">What follows are the sources\' own headlines.</span>',
    );
  });

  test("in every state of the summary the echoes are listed once, every one linked", async () => {
    for (const slug of [BOARD, UNVERIFIED, UNREAD, WITHDRAWN, NONE]) {
      const html = await page(busy, slug);
      const urls = (await topic(slug)).clippings.map((c) => c.url);
      expect(echoLinks(html).sort()).toEqual(urls.sort());
      for (const url of urls) expect(html.split(`href="${url}"`)).toHaveLength(2);
    }
  });
});
