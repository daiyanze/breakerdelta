/** @jsxImportSource dicra */
/**
 * The daily, weekly and monthly reports (owner, 2026-12-20): what code
 * compiles from the runs' records. The read contracts' `report` gives
 * each period's waves by their peak, with the summary each wave's own
 * page shows; this file lays them out as an article to read
 * (`ReportIssue`; owner, 2026-12-22, the redesign): the guide a model
 * wrote for the period when there is one in the page's language (ADR
 * 0039), else the tallest waves' own summaries; then the other waves and
 * the new launches, with the past issues beside them.
 *
 * `/reports` is the back issues (owner, 2026-12-28): a calendar of every
 * report the archives name, a month's report over its weeks. `/reports/<kind>`
 * is that kind's report of the latest run's period,
 * `/reports/<kind>/<period>` one period's: a day, a week's Monday or a
 * month. A kind or a period that is none, and a period with no wave, is not
 * found.
 */
import {
  type Language,
  REPORT_WAVES_MAX,
  type ReadQueries,
  type Report,
  type ReportArchiveEntry,
  type ReportKind,
  ReportKindSchema,
  ReportPeriodSchema,
} from "@bd/contracts";
import {
  EmptyState,
  IssueCalendar,
  type IssueLink,
  type IssueMonth,
  PageHero,
  type ReportArchiveItem,
  ReportIssue,
  type ReportPart,
  type ReportWaveRow,
} from "@bd/ui/patterns";
import { Button } from "@bd/ui/primitives";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext, RouteResult } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { ARCHIVE_PATH } from "./archive-path.ts";
import { monthWeeks } from "./calendar.ts";
import { categoryName } from "./categories.ts";
import { siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { REPORTS_PATH, reportPath } from "./reports-path.ts";
import { firstSentence } from "./sentence.ts";
import { pageStrip } from "./strip.tsx";
import { stripTime, topicPath } from "./topic.tsx";

export { REPORTS_PATH, reportPath };

/** The waves a report ranks with a sentence each; the rest are a list. */
export const REPORT_TOP = 10;

export const KINDS = ReportKindSchema.options;
const DAY_MS = 86_400_000;

/** The last day of the week that starts on `monday`. */
const sundayOf = (monday: string) =>
  new Date(Date.parse(`${monday}T00:00:00Z`) + 6 * DAY_MS).toISOString().slice(0, 10);

/** A calendar day at noon UTC: a date to format with no time zone in play. */
const noon = (day: string) => Date.parse(`${day}T12:00:00Z`);
const format = (lang: Language, options: Intl.DateTimeFormatOptions, ms: number) =>
  new Intl.DateTimeFormat(lang, { ...options, timeZone: "UTC" }).format(ms);

/** A period as the page's language writes it: "Thu, Nov 19", "Nov 16 to Nov 22", "November 2026". */
export function periodLabel(
  kind: ReportKind,
  period: string,
  lang: Language,
  t: Translate,
): string {
  if (kind === "monthly")
    return format(lang, { year: "numeric", month: "long" }, noon(`${period}-01`));
  const day: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  if (kind === "daily") return format(lang, { ...day, weekday: "short" }, noon(period));
  return t("reports.week", {
    first: format(lang, day, noon(period)),
    last: format(lang, day, noon(period) + 6 * DAY_MS),
  });
}

export const KIND_NAME = {
  daily: "reports.name.daily",
  weekly: "reports.name.weekly",
  monthly: "reports.name.monthly",
} as const;
const _ACTION = {
  daily: "reports.action.daily",
  weekly: "reports.action.weekly",
  monthly: "reports.action.monthly",
} as const;

/** A wave's title in the page's language: its short title, its headline, else its source's own. */
export function titleOf(
  wave: Pick<Report["waves"][number], "shortTitles" | "headlines" | "sourceHeadline">,
  lang: Language,
): { text: string; lang: string } {
  return (
    wave.shortTitles.find((h) => h.lang === lang) ??
    wave.headlines.find((h) => h.lang === lang) ??
    wave.sourceHeadline
  );
}

const OTHERS = {
  daily: "reports.others.daily",
  weekly: "reports.others.weekly",
  monthly: "reports.others.monthly",
} as const;

/** Waves whose summaries make the article of a report with no guide. */
export const ARTICLE_WAVES = 6;

type Wave = Report["waves"][number];

/** A report as an article: its headline, and each paragraph with the waves it is about. */
export interface Article {
  title: { text: string; lang: string };
  parts: { text?: { text: string; lang: string }; waves: Wave[] }[];
}

/**
 * The article of a report (owner, 2026-12-22). The guide's in the page's
 * language: a cited wave the report no longer lists is left out. With no
 * guide, the tallest wave gives the headline and the first paragraph, and
 * the next tallest with a summary in the page's language a paragraph each.
 * Null for a report with no wave. The order is the report's own, by peak.
 */
export function articleOf(report: Pick<Report, "waves" | "guide">, lang: Language): Article | null {
  const [lead, ...rest] = report.waves;
  if (lead === undefined) return null;
  const guide = report.guide?.texts.find((x) => x.lang === lang);
  if (guide !== undefined) {
    const bySlug = new Map(report.waves.map((w) => [w.slug, w]));
    return {
      title: { text: guide.title, lang: guide.lang },
      parts: guide.paragraphs.map((p) => ({
        text: { text: p.text, lang: guide.lang },
        waves: p.waves.flatMap((slug) => bySlug.get(slug) ?? []),
      })),
    };
  }
  const summary = (wave: Wave) => wave.summaries.find((s) => s.lang === lang);
  const first = summary(lead);
  return {
    title: lead.headlines.find((h) => h.lang === lang) ?? titleOf(lead, lang),
    parts: [
      { ...(first === undefined ? {} : { text: first }), waves: [lead] },
      ...rest
        .flatMap((wave) => {
          const text = summary(wave);
          return text === undefined ? [] : [{ text, waves: [wave] }];
        })
        .slice(0, ARTICLE_WAVES - 1),
    ],
  };
}

/** How many waves of a report are read after its tallest. */
const REPORT_LINES = 3;

/** The current report of each kind; a kind with none is left out. */
async function current(queries: Pick<ReadQueries, "report">): Promise<Report[]> {
  const reports = await Promise.all(
    KINDS.map((kind) => queries.report({ kind, limit: REPORT_LINES + 1 })),
  );
  return reports.flatMap((r) => (r === null ? [] : [r]));
}

/** A week's number in its year (ISO 8601), from its Monday. */
export function weekNumber(monday: string): number {
  const thursday = noon(monday) + 3 * DAY_MS;
  const year = new Date(thursday).getUTCFullYear();
  return Math.floor((thursday - Date.UTC(year, 0, 1)) / (7 * DAY_MS)) + 1;
}

/**
 * The small line under an issue's headline: how many waves the period had
 * and how tall the tallest stood, as its archive entry counts them. The
 * report's own period takes the report's own figures, so the calendar and
 * the report never differ; an entry from a site before the counts has none,
 * and then a week has its number alone and a day or a month nothing.
 */
function noteOf(
  kind: ReportKind,
  period: string,
  entry: Partial<Pick<ReportArchiveEntry, "waveCount" | "peak">>,
  report: Partial<Pick<Report, "waveCount" | "waves">> | undefined,
  t: Translate,
): { note?: string } {
  const count = report?.waveCount ?? entry.waveCount ?? 0;
  const top = report?.waves?.[0]?.peak ?? entry.peak ?? null;
  const figures = count > 0 && top !== null ? { count, height: Math.round(top) } : null;
  if (kind === "weekly") {
    const week = weekNumber(period);
    return {
      note:
        figures === null
          ? t("reports.note.week", { week })
          : t("reports.note.week.count", { week, ...figures }),
    };
  }
  return figures === null ? {} : { note: t("reports.note.count", figures) };
}

/**
 * The back issues as a calendar (owner, 2026-12-28; `IssueCalendar`): every
 * period the three current reports' archives name, by month, newest first.
 * A month is listed when a daily, a weekly or its own report is in it.
 */
export function issueMonths(
  reports: readonly (Pick<Report, "kind" | "period" | "archive"> &
    Partial<Pick<Report, "waveCount" | "waves">>)[],
  lang: Language,
  t: Translate,
  href: (kind: ReportKind, period: string) => string,
): IssueMonth[] {
  const of = (kind: ReportKind) => {
    const report = reports.find((r) => r.kind === kind);
    const link = (period: string): IssueLink | undefined => {
      const entry = report?.archive.find((e) => e.period === period);
      if (report === undefined || entry === undefined) return undefined;
      return {
        href: href(kind, period),
        label: t("reports.issue", {
          name: t(KIND_NAME[kind]),
          period: periodLabel(kind, period, lang, t),
        }),
        ...(entry.lead === null ? {} : { title: titleOf(entry.lead, lang) }),
        ...noteOf(kind, period, entry, period === report.period ? report : undefined, t),
        ...(period === report.period ? { current: true } : {}),
      };
    };
    return { periods: report?.archive.map((e) => e.period) ?? [], link };
  };
  const [daily, weekly, monthly] = [of("daily"), of("weekly"), of("monthly")];
  const months = new Set([
    ...daily.periods.map((day) => day.slice(0, 7)),
    // A week is in the month of each of its days that has one.
    ...weekly.periods.flatMap((monday) => [monday.slice(0, 7), sundayOf(monday).slice(0, 7)]),
    ...monthly.periods,
  ]);
  return [...months]
    .sort()
    .reverse()
    .map((month) => {
      const own = monthly.link(month);
      return {
        id: month,
        name: periodLabel("monthly", month, lang, t),
        ...(own === undefined
          ? {}
          : { monthly: { ...own, name: t(KIND_NAME.monthly), go: t("reports.go") } }),
        weeks: monthWeeks(month).map((week) => {
          const report = weekly.link(week.monday);
          return {
            days: week.days.map((day) => {
              if (day === null) return null;
              const issue = daily.link(day);
              return {
                day: Number(day.slice(8)),
                ...(issue === undefined ? {} : { report: issue }),
              };
            }),
            ...(report === undefined ? {} : { weekly: report }),
          };
        }),
      };
    });
}

/** Monday to Sunday as the page's language abbreviates them. */
export function weekdayNames(lang: Language, width: "short" | "long" = "short"): string[] {
  // 2026-11-16 is a Monday.
  return Array.from({ length: 7 }, (_, i) =>
    format(lang, { weekday: width }, noon("2026-11-16") + i * DAY_MS),
  );
}

/**
 * A report's archive as the list beside it (owner, 2026-12-21): its
 * periods, newest first, each with its lead's title. Null when it names no
 * other period.
 */
export function archiveOf(
  report: Pick<Report, "kind" | "period" | "archive">,
  lang: Language,
  t: Translate,
  href: (period: string) => string,
): ReportArchiveItem[] | null {
  if (!report.archive.some((e) => e.period !== report.period)) return null;
  return report.archive.map((entry) => ({
    href: href(entry.period),
    period: periodLabel(report.kind, entry.period, lang, t),
    ...(entry.lead === null ? {} : { title: titleOf(entry.lead, lang) }),
    current: entry.period === report.period,
  }));
}

const notFound = () => new Response("not found", { status: 404 });

/** `/reports`: the three current reports. */
export async function reportsPage(ctx: RouteContext): Promise<RouteResult> {
  const [meta, edition, reports, old] = await Promise.all([
    ctx.queries.siteMeta(),
    ctx.queries.edition(),
    // A site whose reports cannot be read still has its page.
    current(ctx.queries).catch((error: unknown) => {
      console.error("the back issues did not load", error);
      return [];
    }),
    ctx.queries.archive().catch(() => null),
  ]);
  const t = translator(ctx.lang);
  const title = `${t("nav.reports")} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description: t("meta.reports", { site: meta.siteName }),
    node: { "@type": "CollectionPage" },
  });
  const months = issueMonths(reports, ctx.lang, t, (kind, period) =>
    pathIn(reportPath(kind, period), ctx.lang, meta),
  );
  return {
    document: (
      <Document
        sheet
        lang={ctx.lang}
        skip={t("skip.main")}
        title={title}
        head={languages.head}
        data={languages.data}
      >
        {pageMasthead({
          lang: ctx.lang,
          site: meta,
          here: ctx.url.origin,
          current: "reports",
          name: meta.siteName,
          strip: pageStrip(ctx, meta, edition, languages.menu),
        })}
        <main class="page" id={MAIN_ID} tabindex={-1}>
          {months.length === 0 ? (
            <>
              <PageHero title={t("reports.page.title")} text={t("reports.page.text")} />
              <EmptyState title={t("empty.title")} text={t("reports.none")} />
            </>
          ) : (
            <IssueCalendar
              heading={t("nav.reports")}
              weekdays={weekdayNames(ctx.lang, "long")}
              weeklyName={t(KIND_NAME.weekly)}
              weekName={t("reports.week.column")}
              hint={t("reports.hint")}
              months={months}
            />
          )}
          {/* The editions from before 1.0 (ADR 0029), when the site has any. */}
          {old === null ? null : (
            <p>
              <Button variant="secondary" href={pathIn(ARCHIVE_PATH, ctx.lang, meta)}>
                {t("reports.before")}
              </Button>
            </p>
          )}
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
  };
}

/** `/reports/<kind>` and `/reports/<kind>/<period>`: one report. */
export async function reportPage(ctx: RouteContext): Promise<RouteResult> {
  const kind = ReportKindSchema.safeParse(ctx.params.kind);
  const asked = ctx.params.period;
  if (!kind.success) return notFound();
  if (asked !== undefined && !ReportPeriodSchema.safeParse(asked).success) return notFound();
  const meta = await ctx.queries.siteMeta();
  const [edition, report] = await Promise.all([
    ctx.queries.edition(),
    ctx.queries.report({
      kind: kind.data,
      ...(asked === undefined ? {} : { period: asked }),
      limit: REPORT_WAVES_MAX,
    }),
  ]);
  if (report === null) return notFound();
  const t = translator(ctx.lang);
  const at = (period?: string, of: ReportKind = report.kind) =>
    pathIn(reportPath(of, period), ctx.lang, meta);
  const name = t(KIND_NAME[report.kind]);
  const period = periodLabel(report.kind, report.period, ctx.lang, t);
  // The address with no period is the latest report's: named so, as its content moves on.
  const title =
    asked === undefined
      ? `${t("reports.latest", { name })} · ${meta.siteName}`
      : `${name}, ${period} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description:
      asked === undefined
        ? t("meta.report.latest", { site: meta.siteName, name })
        : t("meta.report", { site: meta.siteName, name, period }),
    node: { "@type": "CollectionPage" },
  });
  const article = articleOf(report, ctx.lang);
  if (article === null) return notFound();
  // The board knows a wave's last day; beside an earlier period's peak it would mislead.
  const ranking = report.later === null ? (edition?.ranking ?? []) : [];
  const row = (wave: Wave): ReportWaveRow => ({
    href: pathIn(topicPath(wave.slug), ctx.lang, meta),
    title: titleOf(wave, ctx.lang),
    height: wave.peak,
  });
  const cited = (wave: Wave): ReportWaveRow => {
    const trend = ranking.find((r) => r.slug === wave.slug)?.trend;
    return { ...row(wave), ...(trend === undefined ? {} : { trend }) };
  };
  const parts: ReportPart[] = article.parts.map((p) => ({ ...p, waves: p.waves.map(cited) }));
  // The tallest ten are ranked with a sentence each (owner's prototype, 2026-12-28); the rest follow as a list.
  const ranked = report.waves.slice(0, REPORT_TOP);
  const others = report.waves.slice(REPORT_TOP);
  const sentence = (wave: Wave): { text: string; lang: string } | undefined => {
    const summary =
      wave.summaries.find((x) => x.lang === ctx.lang) ??
      (ctx.lang === "zh-Hant" ? wave.summaries.find((x) => x.lang === "zh") : undefined);
    if (summary === undefined) return undefined;
    return { text: firstSentence(summary.text, ctx.lang), lang: summary.lang };
  };
  const top = ranked.map((wave) => ({
    ...row(wave),
    ...(() => {
      const summary = sentence(wave);
      return summary === undefined ? {} : { summary };
    })(),
    meta: t("reports.row.meta", {
      category: wave.category === null ? t("sheet.other") : categoryName(wave.category, t),
      height: Math.round(wave.peak),
      sources: wave.sourceCount,
    }),
    ...(wave.formed ? { tag: t("reports.fresh.tag") } : {}),
  }));
  const counts = new Map<string, number>();
  for (const wave of report.waves) {
    const name = wave.category === null ? t("sheet.other") : categoryName(wave.category, t);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const categories = [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
  const fresh = report.waves.filter((w) => w.formed).slice(0, REPORT_TOP);
  const tallest = report.waves[0];
  // The first image among the waves the first paragraph is about. Code chooses it, never the model.
  const image = meta.newsImages
    ? (article.parts[0]?.waves.find((w) => w.image !== null)?.image ?? null)
    : null;
  const archive = archiveOf(report, ctx.lang, t, at);
  // The period's new launches (新品), in the order code ranked them.
  const launchItems = report.launches.map((l) => ({
    href: l.url,
    title: l.sourceHeadline,
    // The line on what it is (ADR 0045), in the page's language only.
    ...(() => {
      const note = l.notes.find((n) => n.lang === ctx.lang);
      return note === undefined ? {} : { note };
    })(),
    meta: t("reports.launch.meta", {
      row: t(l.launchSources === 1 ? "launches.row.one" : "launches.row.other", {
        group: l.groupName,
        sources: l.launchSources,
      }),
      seen: stripTime(l.firstSeenAt, meta.timeZone, t),
    }),
    ...(l.waveSlug === null
      ? {}
      : {
          wave: {
            href: pathIn(topicPath(l.waveSlug), ctx.lang, meta),
            label: t("reports.launch.wave"),
          },
        }),
  }));
  const step = (p: string | null, key: "reports.earlier" | "reports.later") =>
    p === null
      ? undefined
      : { href: at(p), label: t(key, { period: periodLabel(report.kind, p, ctx.lang, t) }) };
  const earlier = step(report.earlier, "reports.earlier");
  const later = step(report.later, "reports.later");
  return {
    document: (
      <Document
        sheet
        lang={ctx.lang}
        skip={t("skip.main")}
        title={title}
        head={languages.head}
        data={languages.data}
      >
        {pageMasthead({
          lang: ctx.lang,
          site: meta,
          here: ctx.url.origin,
          current: "reports",
          name: meta.siteName,
          strip: pageStrip(ctx, meta, edition, languages.menu),
        })}
        <main class="page" id={MAIN_ID} tabindex={-1}>
          <ReportIssue
            id="report"
            kinds={{
              label: t("reports.kinds"),
              items: KINDS.map((k) => ({
                // The page's own kind keeps its period; another kind shows its latest.
                href: k === report.kind ? at(report.period) : at(undefined, k),
                label: t(KIND_NAME[k]),
                current: k === report.kind,
              })),
            }}
            {...(archive === null
              ? {}
              : {
                  archive: {
                    title: t("reports.archive"),
                    toggle: t("reports.archive"),
                    items: archive,
                  },
                })}
            period={period}
            heading={{
              back: { href: pathIn(REPORTS_PATH, ctx.lang, meta), label: t("nav.reports") },
              title: name,
              note: period,
            }}
            {...(tallest === undefined
              ? {}
              : {
                  lede: t("reports.lede", {
                    count: report.waveCount,
                    height: Math.round(tallest.peak),
                    formed: report.formedCount,
                  }),
                })}
            top={{ title: t("reports.top", { count: top.length }), rows: top }}
            categories={{ title: t("reports.byCategory"), rows: categories }}
            fresh={{ title: t("reports.fresh"), rows: fresh.map(row) }}
            title={article.title}
            {...(image === null
              ? {}
              : {
                  image: {
                    src: image.url,
                    width: image.width,
                    height: image.height,
                    credit: {
                      text: t("newsImage.credit", { host: image.host }),
                      href: image.echoUrl,
                    },
                  },
                })}
            parts={parts}
            wavesLabel={t("reports.guide.refs")}
            points={Math.max(1, ...ranking.map((r) => r.trend.length))}
            {...(article.parts.some((p) => p.text !== undefined)
              ? { note: t("reports.written") }
              : {})}
            {...(others.length === 0
              ? {}
              : {
                  others: {
                    title: t(OTHERS[report.kind]),
                    waves: others.map(row),
                    all: t("reports.others.all", { count: others.length }),
                    fewer: t("reports.others.fewer"),
                  },
                })}
            {...(launchItems.length === 0
              ? {}
              : {
                  launches: {
                    id: "report-launches",
                    name: t("launches.name"),
                    items: launchItems,
                  },
                })}
            {...(earlier === undefined && later === undefined
              ? {}
              : {
                  pager: {
                    label: t("reports.pager"),
                    ...(earlier === undefined ? {} : { earlier }),
                    ...(later === undefined ? {} : { later }),
                  },
                })}
          />
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
  };
}
