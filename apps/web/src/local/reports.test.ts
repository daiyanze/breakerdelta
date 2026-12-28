import { describe, expect, test } from "bun:test";
import type { ReadQueries, Report } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { ARTICLE_WAVES, articleOf, periodLabel } from "../core/pages/reports.tsx";
import { createSite } from "../core/site.ts";
import { translator } from "../core/strings/index.ts";

// The daily, weekly and monthly reports (owner, 2026-12-20), as the site
// serves them. The site core cannot import fixtures (check-deps), so they
// are checked here. The busy set's latest run is Thursday 2026-11-19.

const busy = createFixtureReadQueries("busy");

async function get(q: ReadQueries, path: string): Promise<Response> {
  return createSite(() => q).fetch(new Request(`http://x${path}`));
}

async function page(q: ReadQueries, path: string): Promise<string> {
  const res = await get(q, path);
  expect({ path, status: res.status }).toEqual({ path, status: 200 });
  return res.text();
}

const main = (html: string) => html.slice(html.indexOf("<main"), html.indexOf("</main>"));
const count = (text: string, part: string) => text.split(part).length - 1;

describe("the reports on the latest front page", () => {
  test("the guide's headline and links to the three reports, and the week's tallest waves (owner, 2026-12-22)", async () => {
    const weekly = await busy.report({ kind: "weekly", limit: 5 });
    if (weekly === null) throw new Error("busy has a weekly report");
    const html = main(await page(busy, "/"));
    for (const kind of ["daily", "weekly", "monthly"]) {
      expect(html).toContain(`<a class="FrontBlocks-report" href="/reports/${kind}">`);
    }
    const block = html.slice(html.indexOf(">Tallest this week<"), html.indexOf(">Top of each"));
    const peaks = [...block.matchAll(/FrontBlocks-number">(\d+)</g)].map((m) => Number(m[1]));
    expect(peaks).toEqual(weekly.waves.slice(0, 5).map((w) => Math.round(w.peak)));
    const zh = main(await page(busy, "/zh-hans/"));
    expect(zh).toContain('<a class="FrontBlocks-report" href="/zh-hans/reports/daily">日报</a>');
  });

  test("the guide: a paragraph's first sentence with the waves it cites, never the lead alone; no guide, the reports' name", async () => {
    const zh = main(await page(busy, "/zh-hans/"));
    expect(zh).toContain(">创始人不回归，智能体第一次碰到边界</h2>");
    expect(count(zh, '<p class="FrontBlocks-text"')).toBe(2);
    const guide = zh.slice(zh.indexOf("FrontBlocks-guide-head"), zh.indexOf("FrontBlocks-pair"));
    expect(guide).not.toContain("/topic/chipmaker-board-founder-ceo");
    expect(guide).toContain("/zh-hans/topic/six-banks-offline");
    const bare: ReadQueries = {
      ...busy,
      report: async (q) => {
        const report = await busy.report(q);
        return report === null ? null : { ...report, guide: null };
      },
    };
    const none = main(await page(bare, "/zh-hans/"));
    expect(none).toContain(">日报、周报、月报</h2>");
    expect(none).not.toContain("FrontBlocks-text");
  });

  test("an earlier edition's page has no reports; a site whose reports cannot be read keeps its front page", async () => {
    expect(await page(busy, "/edition/20261119T0200")).not.toContain("FrontBlocks-report");
    const broken: ReadQueries = {
      ...busy,
      report: async () => {
        throw new Error("no reports today");
      },
    };
    const logged: unknown[][] = [];
    const error = console.error;
    console.error = (...args: unknown[]) => logged.push(args);
    try {
      const html = await page(broken, "/");
      expect(html).toContain('<section class="Mosaic"');
      expect(html).toContain("Top of each section");
      expect(html).not.toContain("FrontBlocks-report");
    } finally {
      console.error = error;
    }
    expect(logged).toHaveLength(2);
  });
});

/** The busy set with a change to its reports. */
const changed = (change: (r: Report) => Report): ReadQueries => ({
  ...busy,
  report: async (opts) => {
    const r = await busy.report(opts);
    return r === null ? null : change(r);
  },
});

describe("a report's page (owner, 2026-12-22)", () => {
  test("its period, the kinds, and every wave of the report once", async () => {
    const report = await busy.report({ kind: "weekly", period: "2026-11-16" });
    if (report === null) throw new Error("busy has a weekly report");
    const html = await page(busy, "/reports/weekly/2026-11-16");
    expect(html).toContain("<title>Weekly, Nov 16 to Nov 22 · ");
    expect(html).toContain('<a class="LandingNameplate-link" href="/reports" aria-current="page">');
    const out = main(html);
    expect(out).toContain('<p class="ReportIssue-period">Nov 16 to Nov 22</p>');
    // The page's own kind keeps its period; the others open their latest.
    expect(out).toContain(
      '<a class="ReportIssue-kind" href="/reports/daily">Daily</a>' +
        '<a class="ReportIssue-kind" href="/reports/weekly/2026-11-16" aria-current="page">Weekly</a>' +
        '<a class="ReportIssue-kind" href="/reports/monthly">Monthly</a>',
    );
    for (const wave of report.waves) {
      expect([
        wave.slug,
        count(out, `<a class="ReportIssue-wave" href="/topic/${wave.slug}"`),
      ]).toEqual([wave.slug, 1]);
    }
  });

  test("the guide in the page's language is the article: its headline, its paragraphs, the waves each cites", async () => {
    const report = await busy.report({ kind: "daily" });
    const text = report?.guide?.texts.find((x) => x.lang === "zh");
    if (text === undefined) throw new Error("busy's guide has a Chinese text");
    const zh = main(await page(busy, "/zh-hans/reports/daily"));
    expect(zh).toContain(`<h1 class="ReportIssue-title" id="report" lang="zh">${text.title}</h1>`);
    expect(count(zh, '<div class="ReportIssue-part">')).toBe(text.paragraphs.length);
    const others = zh.indexOf("这一天的其他浪");
    expect(others).toBeGreaterThan(-1);
    for (const slug of text.paragraphs.flatMap((p) => p.waves)) {
      const at = zh.indexOf(`<a class="ReportIssue-wave" href="/zh-hans/topic/${slug}"`);
      expect(at).toBeGreaterThan(-1);
      expect(at).toBeLessThan(others);
    }
    expect(zh).toContain("AI 撰写，引用已由代码核对");
  });

  test("with no guide, or none in the page's language, the tallest waves' own summaries are the article", async () => {
    const report = await busy.report({ kind: "daily" });
    const lead = report?.waves[0];
    const summary = lead?.summaries.find((s) => s.lang === "en");
    if (report === null || lead === undefined || summary === undefined)
      throw new Error("busy's tallest wave has a summary");
    const none = changed((r) => ({ ...r, guide: null }));
    const chinese = changed((r) =>
      r.guide === null
        ? r
        : { ...r, guide: { ...r.guide, texts: r.guide.texts.filter((x) => x.lang === "zh") } },
    );
    for (const q of [none, chinese]) {
      const out = main(await page(q, "/reports/daily"));
      const title = lead.headlines.find((h) => h.lang === "en")?.text ?? "";
      expect(out.slice(out.indexOf("<h1"), out.indexOf("</h1>"))).toContain(title.slice(0, 20));
      expect(out).toContain(summary.text.slice(0, 40));
    }
    const article = articleOf({ ...report, guide: null }, "en");
    expect(article?.parts.length).toBeLessThanOrEqual(ARTICLE_WAVES);
    expect(article?.parts[0]?.waves.map((w) => w.slug)).toEqual([lead.slug]);
    for (const part of article?.parts.slice(1) ?? []) expect(part.text).toBeDefined();
    // A lead with no summary is still the headline, with its wave and no words.
    const bare = articleOf({ waves: [{ ...lead, summaries: [] }], guide: null }, "en");
    expect(bare?.parts).toEqual([{ waves: [{ ...lead, summaries: [] }] }]);
    expect(articleOf({ waves: [], guide: null }, "en")).toBeNull();
  });

  test("a cited wave has its last day as a chart in the latest issue only: the board does not know an earlier period's", async () => {
    const now = main(await page(busy, "/reports/daily"));
    expect(now).toContain('<span class="ReportIssue-area"');
    const past = changed((r) => ({ ...r, later: "2026-11-20" }));
    expect(main(await page(past, "/reports/daily"))).not.toContain("ReportIssue-area");
  });

  test("with news images on, the first image among the first paragraph's waves; with none, or off, no picture", async () => {
    const image = {
      url: "https://img.example/a.jpg",
      width: 1200,
      height: 800,
      host: "news.example",
      echoId: "echo-image",
      echoUrl: "https://news.example/a",
    };
    const slug = (await busy.report({ kind: "daily" }))?.guide?.texts[0]?.paragraphs[0]?.waves[0];
    const pictured = changed((r) => ({
      ...r,
      waves: r.waves.map((w) => ({ ...w, image: w.slug === slug ? image : null })),
    }));
    const on = (q: ReadQueries): ReadQueries => ({
      ...q,
      siteMeta: async () => ({ ...(await busy.siteMeta()), newsImages: true }),
    });
    const out = main(await page(on(pictured), "/reports/daily"));
    expect(count(out, "<img")).toBe(1);
    expect(out).toContain('src="https://img.example/a.jpg"');
    expect(out).toContain('<a class="ReportIssue-credit" href="https://news.example/a">');
    const bare = changed((r) => ({ ...r, waves: r.waves.map((w) => ({ ...w, image: null })) }));
    expect(main(await page(on(bare), "/reports/daily"))).not.toContain("<img");
    expect(main(await page(pictured, "/reports/daily"))).not.toContain("<img");
  });

  test("the period's new launches are a section of their own, linking out (新品)", async () => {
    const report = await busy.report({ kind: "daily" });
    if (report === null) throw new Error("busy has a daily report");
    expect(report.launches.length).toBeGreaterThan(0);
    const html = main(await page(busy, "/zh-hans/reports/daily"));
    expect(html).toContain('id="report-launches"');
    expect(count(html, '<li class="ReportIssue-launch">')).toBe(report.launches.length);
    expect(html).toContain(`href="${report.launches[0]?.url}"`);
    // A launch's line in the page's language (ADR 0045), and none in another.
    expect(html).toContain("把同一个提示词并排交给几个模型运行的笔记本");
    expect(html).not.toContain("A notebook that runs one prompt on several models");
  });

  test("a report with no launch has no launches section", async () => {
    const report = await busy.report({ kind: "daily" });
    if (report === null) throw new Error("busy has a daily report");
    const quiet: ReadQueries = { ...busy, report: async () => ({ ...report, launches: [] }) };
    const html = main(await page(quiet, "/reports/daily"));
    expect(html).not.toContain("report-launches");
  });

  test("the address with no period is the latest report, named so", async () => {
    const latest = await page(busy, "/reports/monthly");
    expect(latest).toContain("<title>Latest Monthly report · ");
    expect(main(latest)).toBe(main(await page(busy, "/reports/monthly/2026-11")));
  });

  test("the issues before and after are links under it; the past issues a list, this one marked (owner, 2026-12-21)", async () => {
    const report = await busy.report({ kind: "daily" });
    const lead = report?.archive[0]?.lead;
    if (report === null || lead === undefined || lead === null)
      throw new Error("busy has a daily report");
    const around: ReadQueries = {
      ...busy,
      report: async () => ({
        ...report,
        period: "2026-11-19",
        earlier: "2026-11-17",
        later: "2026-12-01",
        archive: [
          { period: "2026-12-01", lead },
          { period: "2026-11-19", lead },
          { period: "2026-11-17", lead: null },
        ],
      }),
    };
    const out = main(await page(around, "/ja/reports/daily/2026-11-19"));
    const steps = [...out.matchAll(/<a class="ReportIssue-step" href="([^"]+)" rel="(\w+)"/g)];
    expect(steps.map((m) => [m[1], m[2]])).toEqual([
      ["/ja/reports/daily/2026-11-17", "prev"],
      ["/ja/reports/daily/2026-12-01", "next"],
    ]);
    expect(out).toContain("前の号：");
    // The column and the phone's list: each issue twice, newest first.
    const issues = [
      ...out.matchAll(/<a class="ReportIssue-issue" href="([^"]+)"( aria-current="page")?>/g),
    ];
    expect(issues.map((m) => [m[1], m[2] !== undefined])).toEqual(
      Array(2)
        .fill([
          ["/ja/reports/daily/2026-12-01", false],
          ["/ja/reports/daily/2026-11-19", true],
          ["/ja/reports/daily/2026-11-17", false],
        ])
        .flat(),
    );
    // An issue whose lead is gone shows its period alone.
    expect(out).toMatch(/reports\/daily\/2026-11-17"><strong>[^<]*17[^<]*<\/strong><\/a>/);
  });

  test("a report alone in its archive has no list of past issues and no links around it", async () => {
    const out = main(await page(busy, "/reports/daily"));
    expect(out).not.toContain("ReportIssue-shelf");
    expect(out).not.toContain("ReportIssue-pager");
  });

  test("not found: a kind that is none, a period that is none of its kind, a period with no wave", async () => {
    for (const path of [
      "/reports/yearly",
      "/reports/daily/2026-11",
      "/reports/monthly/2026-11-19",
      "/reports/weekly/2026-11-17",
      "/reports/daily/2026-11-18",
      "/reports/daily/not-a-day",
    ]) {
      expect([path, (await get(busy, path)).status]).toEqual([path, 404]);
    }
  });

  test("the reports page shows the three tiles; with no report yet it says so", async () => {
    const out = main(await page(busy, "/zh-hans/reports"));
    expect(out).toContain('<h1 class="PageHero-title">报告。</h1>');
    expect(count(out, '<li class="Reports-tile"')).toBe(3);
    const none: ReadQueries = { ...busy, report: async () => null };
    const empty = main(await page(none, "/reports"));
    expect(empty).not.toContain('class="Reports"');
    expect(empty).toContain("No report yet");
  });
});

describe("a period as the page's language writes it", () => {
  test("a day with its weekday, a week by its first and last day, a month by its name", () => {
    const en = translator("en");
    expect(periodLabel("daily", "2026-11-19", "en", en)).toBe("Thu, Nov 19");
    expect(periodLabel("weekly", "2026-12-28", "en", en)).toBe("Dec 28 to Jan 3");
    expect(periodLabel("monthly", "2026-11", "en", en)).toBe("November 2026");
    const zh = translator("zh");
    expect(periodLabel("weekly", "2026-11-16", "zh", zh)).toBe("11月16日 至 11月22日");
    expect(periodLabel("monthly", "2026-11", "zh", zh)).toBe("2026年11月");
  });
});
