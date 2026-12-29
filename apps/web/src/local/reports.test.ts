import { describe, expect, test } from "bun:test";
import type { ReadQueries, Report } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import {
  ARTICLE_WAVES,
  articleOf,
  issueMonths,
  periodLabel,
  weekdayNames,
  weekNumber,
} from "../core/pages/reports.tsx";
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
    expect(out).toContain('<h1 class="ReportIssue-head-title">Weekly</h1>');
    expect(out).toContain('<span class="ReportIssue-head-note">Nov 16 to Nov 22</span>');
    // The page's own kind keeps its period; the others open their latest.
    expect(out).toContain(
      '<a class="ReportIssue-kind" href="/reports/daily">Daily</a>' +
        '<a class="ReportIssue-kind" href="/reports/weekly/2026-11-16" aria-current="page">Weekly</a>' +
        '<a class="ReportIssue-kind" href="/reports/monthly">Monthly</a>',
    );
    for (const wave of report.waves) {
      // The tallest are ranked under the article, the rest are listed by category;
      // the article may cite either again.
      expect([wave.slug, out.includes(` href="/topic/${wave.slug}"`)]).toEqual([wave.slug, true]);
    }
  });

  test("the guide in the page's language is the article: its headline, its paragraphs, the waves each cites", async () => {
    const report = await busy.report({ kind: "daily" });
    const text = report?.guide?.texts.find((x) => x.lang === "zh");
    if (text === undefined) throw new Error("busy's guide has a Chinese text");
    const zh = main(await page(busy, "/zh-hans/reports/daily"));
    expect(zh).toContain(`<h2 class="ReportIssue-title" id="report" lang="zh">${text.title}</h2>`);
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
      expect(out.slice(out.indexOf("<h2"), out.indexOf("</h2>"))).toContain(title.slice(0, 20));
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
          { period: "2026-12-01", lead, waveCount: 3, peak: 40 },
          { period: "2026-11-19", lead, waveCount: 16, peak: 196 },
          { period: "2026-11-17", lead: null, waveCount: 0, peak: null },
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

  test("the back issues: a calendar of the reports there are; with none yet it says so (owner, 2026-12-28)", async () => {
    const out = main(await page(busy, "/zh-hans/reports"));
    // The page's name is a small line; the calendar is the page (owner's prototype, 2026-12-28).
    expect(out).toContain('<h1 class="IssueCalendar-heading">往期</h1>');
    expect(out).not.toContain("PageHero");
    expect(out).toContain("<span>星期一</span>");
    expect(out).toContain("<span>星期日</span><span>这一周</span>");
    // One month, its own report as a strip: the paper, the name, the lead, the figures.
    expect(count(out, '<section class="IssueCalendar-month"')).toBe(1);
    expect(out).toContain('id="issues-2026-11">2026年11月</h2>');
    expect(out).toContain(
      '<a class="IssueCalendar-link" href="/zh-hans/reports/monthly/2026-11" aria-label="月报，2026年11月" aria-current="true">' +
        '<span class="IssueCalendar-paper">月报</span>',
    );
    expect(out).toMatch(
      /<span class="IssueCalendar-note">\d+ 道浪，最高 \d+<\/span><\/div><span class="IssueCalendar-go">读月报<\/span>/,
    );
    // November 2026: six weeks from Monday, thirty days, one with a report.
    expect(count(out, '<ol class="IssueCalendar-week">')).toBe(6);
    expect(count(out, '<span class="IssueCalendar-day">')).toBe(30);
    expect(out).toContain(
      '<a class="IssueCalendar-link" href="/zh-hans/reports/daily/2026-11-19" aria-label="日报，11月19日周四" aria-current="true">' +
        '<span class="IssueCalendar-day">19</span><span class="IssueCalendar-title" lang="zh">创始人 CEO 出局</span>' +
        '<span class="IssueCalendar-note">',
    );
    // A week has its number, and the current one its figures.
    expect(out).toMatch(/<span class="IssueCalendar-note">第 47 周，\d+ 道浪，最高 \d+<\/span>/);
    // The week's report closes its own row.
    expect(out).toContain(
      '<span class="IssueCalendar-day">22</span></li><li class="IssueCalendar-cell" data-weekly>' +
        '<a class="IssueCalendar-link" href="/zh-hans/reports/weekly/2026-11-16"',
    );
    expect(out).toContain('href="/zh-hans/archive" data-variant="secondary">1.0 之前的旧版</a>');
    expect(await page(busy, "/reports")).toContain(
      '<a class="LandingNameplate-link" href="/reports" aria-current="page">Back issues</a>',
    );
    const none: ReadQueries = { ...busy, report: async () => null, archive: async () => null };
    const empty = main(await page(none, "/reports"));
    expect(empty).not.toContain("IssueCalendar");
    expect(empty).not.toContain("/archive");
    expect(empty).toContain("No report yet");
    expect(empty).toContain('<h1 class="PageHero-title">');
    const broken: ReadQueries = {
      ...busy,
      report: async () => {
        throw new Error("no reports");
      },
    };
    expect(main(await page(broken, "/reports"))).toContain("No report yet");
  });

  test("the calendar's months: every period the archives name, newest first; a week in two months is in both", () => {
    const t = translator("en");
    const lead = null;
    const none = { lead, waveCount: 0, peak: null };
    const months = issueMonths(
      [
        {
          kind: "daily",
          period: "2026-12-02",
          archive: ["2026-12-02", "2026-12-01", "2026-11-30"].map((period) => ({
            period,
            ...none,
          })),
        },
        { kind: "weekly", period: "2026-11-30", archive: [{ period: "2026-11-30", ...none }] },
        { kind: "monthly", period: "2026-12", archive: [{ period: "2026-10", ...none }] },
      ],
      "en",
      t,
      (kind, period) => `/${kind}/${period}`,
    );
    expect(months.map((m) => m.id)).toEqual(["2026-12", "2026-11", "2026-10"]);
    expect(months.map((m) => m.monthly?.href)).toEqual([undefined, undefined, "/monthly/2026-10"]);
    const [december, november] = months;
    // The week of Nov 30: the last row of November and the first of December.
    expect(november?.weeks.at(-1)?.weekly?.href).toBe("/weekly/2026-11-30");
    expect(december?.weeks[0]?.weekly).toEqual({
      href: "/weekly/2026-11-30",
      label: "Weekly, Nov 30 to Dec 6",
      note: "Week 49",
      current: true,
    });
    expect(november?.weeks.at(-1)?.days[0]).toEqual({
      day: 30,
      report: { href: "/daily/2026-11-30", label: "Daily, Mon, Nov 30" },
    });
    expect(december?.weeks[0]?.days.slice(0, 3)).toEqual([
      null,
      { day: 1, report: { href: "/daily/2026-12-01", label: "Daily, Tue, Dec 1" } },
      {
        day: 2,
        report: { href: "/daily/2026-12-02", label: "Daily, Wed, Dec 2", current: true },
      },
    ]);
    expect(weekdayNames("en")).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(weekdayNames("en", "long")[0]).toBe("Monday");
    // A week's number is its Thursday's (ISO 8601).
    expect(["2026-11-16", "2026-12-28", "2027-01-04", "2024-12-30"].map(weekNumber)).toEqual([
      47, 53, 1, 1,
    ]);
    // A running week that ends in a month not begun yet does not list that month.
    const ahead = issueMonths(
      [
        {
          kind: "daily",
          period: "2026-12-29",
          archive: [{ period: "2026-12-29", ...none }],
        },
        { kind: "weekly", period: "2026-12-28", archive: [{ period: "2026-12-28", ...none }] },
      ],
      "en",
      t,
      (kind, period) => `/${kind}/${period}`,
    );
    expect(ahead.map((m) => m.id)).toEqual(["2026-12"]);
    expect(ahead[0]?.weeks.at(-1)?.weekly?.href).toBe("/weekly/2026-12-28");
    // Every period has its figures; the report's own period takes the report's.
    const counted = issueMonths(
      [
        {
          kind: "daily",
          period: "2026-12-02",
          // The first of December has its entry's own figures; the report's day, the report's.
          archive: [
            { period: "2026-12-02", lead, waveCount: 13, peak: 70 },
            { period: "2026-12-01", lead, waveCount: 9, peak: 41.4 },
          ],
          waveCount: 12,
          waves: [{ peak: 74.6 }] as unknown as Report["waves"],
        },
      ],
      "en",
      t,
      (kind, period) => `/${kind}/${period}`,
    );
    expect(counted[0]?.weeks[0]?.days.slice(1, 3).map((d) => d?.report?.note)).toEqual([
      "9 waves, tallest 41",
      "12 waves, tallest 75",
    ]);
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
