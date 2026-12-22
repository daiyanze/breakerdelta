import { describe, expect, test } from "bun:test";
import type { ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { layout, periodLabel } from "../core/pages/reports.tsx";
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

describe("a report's page", () => {
  test("its heading, its figures, the kinds as filters and its waves by peak", async () => {
    const report = await busy.report({ kind: "weekly", period: "2026-11-16" });
    if (report === null) throw new Error("busy has a weekly report");
    const html = await page(busy, "/reports/weekly/2026-11-16");
    expect(html).toContain("<title>Weekly, Nov 16 to Nov 22 · ");
    const out = main(html);
    expect(out).toContain('<h1 class="PageHero-title">Weekly report.</h1>');
    expect(out).toContain(
      `Nov 16 to Nov 22: ${report.waveCount} waves up so far, ${report.formedCount} of them new.`,
    );
    // The page's own kind keeps its period; the others open their latest.
    expect(out).toContain(
      '<a class="Filters-item" href="/reports/daily">Daily</a>' +
        '<a class="Filters-item" href="/reports/weekly/2026-11-16" aria-current="page">Weekly</a>' +
        '<a class="Filters-item" href="/reports/monthly">Monthly</a>',
    );
    // Every wave of the report is on the page once, the tallest as the lead.
    const first = report.waves[0];
    expect(out).toContain(
      `<h2 class="ReportIssue-lead-title"><a class="ReportIssue-link" href="/topic/${first?.slug}"`,
    );
    for (const wave of report.waves) {
      // Once as an item; the guide's links to it are apart.
      expect([
        wave.slug,
        count(out, `class="ReportIssue-link" href="/topic/${wave.slug}"`) +
          count(out, `class="ReportIssue-brief" href="/topic/${wave.slug}"`),
      ]).toEqual([wave.slug, 1]);
    }
    expect(out).toContain(`<span class="ReportIssue-height-number">${first?.peak}</span>`);
    // The lead's summary is the one its own page shows, in the page's language.
    const body = first?.summaries.find((s) => s.lang === "en");
    if (body === undefined) throw new Error("busy's tallest wave has a summary");
    expect(out).toContain(body.text.slice(0, 40));
    // The sections are the index's anchors.
    const jumps = [...out.matchAll(/<a class="ReportIssue-jump" href="#([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(jumps.length).toBeGreaterThan(0);
    for (const id of jumps) expect(out).toContain(`id="${id}"`);
    expect(out).not.toContain("Ranking-row");
    // A set has no period before or after.
    expect(out).not.toContain("ReportIssue-past");
    expect(html).toContain('<a class="Masthead-link" href="/reports" aria-current="page">');
  });

  test("the guide a model wrote leads the page, in the page's language, with links to the waves it cites", async () => {
    const report = await busy.report({ kind: "daily" });
    const guide = report?.guide;
    if (!guide) throw new Error("busy has a guide");
    const zh = main(await page(busy, "/zh-hans/reports/daily"));
    const text = guide.texts.find((x) => x.lang === "zh");
    if (text === undefined) throw new Error("busy's guide has a Chinese text");
    expect(zh.indexOf('class="ReportIssue-guide"')).toBeLessThan(
      zh.indexOf('class="ReportIssue-lead"'),
    );
    expect(zh).toContain('<strong class="ReportIssue-flag" data-guide="true">导读</strong>');
    expect(zh).toContain(`<h2 class="ReportIssue-guide-title" lang="zh">${text.title}</h2>`);
    expect(count(zh, '<div class="ReportIssue-paragraph">')).toBe(text.paragraphs.length);
    // Each cited wave is a link to its page, named by the wave's own title.
    for (const slug of text.paragraphs.flatMap((p) => p.waves)) {
      expect(zh).toContain(`<a class="ReportIssue-cite" href="/zh-hans/topic/${slug}"`);
    }
    expect(zh).toContain("由模型根据下面各条摘要写成");
    // A site with no guide for the period, or none in the page's language, shows none.
    const none: ReadQueries = {
      ...busy,
      report: async (opts) => {
        const r = await busy.report(opts);
        return r === null ? null : { ...r, guide: null };
      },
    };
    expect(main(await page(none, "/reports/daily"))).not.toContain("ReportIssue-guide");
    const english: ReadQueries = {
      ...busy,
      report: async (opts) => {
        const r = await busy.report(opts);
        return r === null || r.guide === null
          ? r
          : { ...r, guide: { ...r.guide, texts: r.guide.texts.filter((x) => x.lang === "en") } };
      },
    };
    expect(main(await page(english, "/ja/reports/daily"))).not.toContain("ReportIssue-guide");
  });

  test("with news images on (owner, 2026-12-21): the lead's, the highlights', and one beside each guide paragraph from a wave it cites", async () => {
    const pictured: ReadQueries = {
      ...busy,
      siteMeta: async () => ({ ...(await busy.siteMeta()), newsImages: true }),
    };
    const out = main(await page(pictured, "/zh-hans/reports/daily"));
    expect(out).toContain('<article class="ReportIssue-lead" data-image="true">');
    expect(count(out, '<li class="ReportIssue-highlight"><figure class="NewsImage">')).toBe(3);
    const report = await busy.report({ kind: "daily" });
    const paragraphs = report?.guide?.texts.find((x) => x.lang === "zh")?.paragraphs ?? [];
    expect(paragraphs.length).toBeGreaterThan(0);
    const withImage = count(out, '<div class="ReportIssue-paragraph" data-image=');
    expect(withImage).toBeGreaterThan(0);
    expect(withImage + count(out, '<div class="ReportIssue-paragraph">')).toBe(paragraphs.length);
    // Off, as the busy set has it: no image anywhere.
    expect(main(await page(busy, "/zh-hans/reports/daily"))).not.toContain("NewsImage");
  });

  test("the waves with no category are the last section (owner, 2026-12-21)", async () => {
    const report = await busy.report({ kind: "weekly", limit: 40 });
    if (report === null) throw new Error("busy has a weekly report");
    const waves = report.waves.map((w, i) => ({
      ...w,
      category: i % 3 === 0 ? null : i % 3 === 1 ? "models" : "agents",
    }));
    const keys = [...layout(waves).sections.keys()];
    expect(keys.at(-1)).toBe("other");
    expect(new Set(keys)).toEqual(new Set(["other", "models", "agents"]));
  });

  test("the period's new launches are a section before the waves', first in the index, linking out (新品)", async () => {
    const report = await busy.report({ kind: "daily" });
    if (report === null) throw new Error("busy has a daily report");
    expect(report.launches.length).toBeGreaterThan(0);
    const html = main(await page(busy, "/zh-hans/reports/daily"));
    const launches = html.indexOf('id="report-launches"');
    expect(launches).toBeGreaterThan(-1);
    expect(html).toContain('href="#report-launches"');
    expect(html).toContain(`${report.launches.length} 个新品`);
    expect(html).toContain(`href="${report.launches[0]?.url}"`);
    // A launch's line in the page's language (ADR 0045), and none in another.
    expect(html).toContain("把同一个提示词并排交给几个模型运行的笔记本");
    expect(html).not.toContain("A notebook that runs one prompt on several models");
    // Before every wave section.
    const firstSection = html.indexOf('id="section-');
    if (firstSection > -1) expect(launches).toBeLessThan(firstSection);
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

  test("the issues before and after are a bar above it; the past issues a list by month, this one marked (owner, 2026-12-21)", async () => {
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
    // The column and the phone's list: each issue twice, grouped by month, newest first.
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
    expect(count(out, 'class="ReportIssue-shelf-month"')).toBe(4);
    expect(out).toContain(
      '<span class="ReportIssue-issue-day">19<small class="ReportIssue-issue-note">木</small></span>',
    );
    // An issue whose lead is gone shows its day alone.
    expect(out).toContain(
      '17<small class="ReportIssue-issue-note">火</small></span><span class="ReportIssue-issue-title"></span>',
    );
  });

  test("a report alone in its archive has no list of past issues and no bar", async () => {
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
