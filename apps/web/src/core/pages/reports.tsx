/** @jsxImportSource preact */
/**
 * The daily, weekly and monthly reports (owner, 2026-12-20): what code
 * compiles from the runs' records. The read contracts' `report` gives
 * each period's waves by their peak, with the summary each wave's own
 * page shows; this file lays them out as a page to read (`ReportIssue`):
 * the guide a model wrote for the period when there is one (ADR 0039),
 * the lead, the highlights, the waves by category and the briefs, with
 * the past issues beside them and the issues before and after above.
 *
 * `/reports` shows the three current reports as tiles (the front page's
 * block). `/reports/<kind>` is that kind's report of the latest run's
 * period, `/reports/<kind>/<period>` one period's: a day, a week's Monday
 * or a month. A kind or a period that is none, and a period with no wave,
 * is not found.
 */
import {
  type Language,
  REPORT_SUMMARIES,
  REPORT_WAVES_MAX,
  type ReadQueries,
  type Report,
  type ReportKind,
  ReportKindSchema,
  ReportPeriodSchema,
  type SiteMeta,
} from "@bd/contracts";
import {
  EmptyState,
  PageHero,
  REPORT_HIGHLIGHTS,
  REPORT_LINES,
  type ReportArchiveItem,
  ReportIssue,
  type ReportItem,
  Reports,
} from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { VNode } from "preact";
import { pathIn } from "../languages.ts";
import type { RouteContext, RouteResult } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { categoryName } from "./categories.tsx";
import { siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { newsImage } from "./news-image.ts";
import { REPORTS_PATH, reportPath } from "./reports-path.ts";
import { pageStrip } from "./strip.tsx";
import { stripTime, topicPath } from "./topic.tsx";

export { REPORTS_PATH, reportPath };

const KINDS = ReportKindSchema.options;
const DAY_MS = 86_400_000;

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

const NAME = {
  daily: "reports.name.daily",
  weekly: "reports.name.weekly",
  monthly: "reports.name.monthly",
} as const;
const ACTION = {
  daily: "reports.action.daily",
  weekly: "reports.action.weekly",
  monthly: "reports.action.monthly",
} as const;

/** One line of figures: how many waves were up in the period, and how many formed in it. */
function figures(report: Report, period: string, t: Translate): string {
  return t(report.complete ? "reports.figures" : "reports.figures.open", {
    period,
    count: report.waveCount,
    formed: report.formedCount,
  });
}

/** A wave's title in the page's language: its short title, its headline, else its source's own. */
function titleOf(
  wave: Pick<Report["waves"][number], "shortTitles" | "headlines" | "sourceHeadline">,
  lang: Language,
): { text: string; lang: string } {
  return (
    wave.shortTitles.find((h) => h.lang === lang) ??
    wave.headlines.find((h) => h.lang === lang) ??
    wave.sourceHeadline
  );
}

const FORMED = {
  daily: "reports.formed.daily",
  weekly: "reports.formed.weekly",
  monthly: "reports.formed.monthly",
} as const;

/** A section's id on the page: the anchor the index of sections links to. */
const sectionId = (key: string) => `section-${key}`;
/** The key of the section for waves with no category. */
const OTHER = "other";
const BRIEFS = "briefs";

/**
 * A report's waves laid out as the page reads (owner, 2026-12-20): the
 * tallest is the lead, the next `REPORT_HIGHLIGHTS` the highlights, the
 * rest of those that carry a summary are grouped by category in the
 * order of each category's tallest wave, the waves with no category last
 * (owner, 2026-12-21), and the waves after them are the briefs. The
 * order is the report's own, by peak; nothing is ranked here.
 */
export function layout(waves: Report["waves"]) {
  const [lead, ...rest] = waves;
  const highlights = rest.slice(0, REPORT_HIGHLIGHTS);
  const full = Math.max(REPORT_SUMMARIES, 1 + REPORT_HIGHLIGHTS);
  const sections = new Map<string, Report["waves"]>();
  for (const wave of waves.slice(1 + REPORT_HIGHLIGHTS, full)) {
    const key = wave.category ?? OTHER;
    sections.set(key, [...(sections.get(key) ?? []), wave]);
  }
  const other = sections.get(OTHER);
  if (other !== undefined) {
    sections.delete(OTHER);
    sections.set(OTHER, other);
  }
  return { lead, highlights, sections, briefs: waves.slice(full) };
}

/** The current report of each kind; a kind with none is left out. */
async function current(queries: Pick<ReadQueries, "report">): Promise<Report[]> {
  const reports = await Promise.all(
    KINDS.map((kind) => queries.report({ kind, limit: REPORT_LINES + 1 })),
  );
  return reports.flatMap((r) => (r === null ? [] : [r]));
}

/**
 * The three current reports as tiles: the front page's block and the
 * reports page's. Null when no report has a wave, or when they cannot be
 * read: the front page stands without them.
 */
export async function reportTiles(
  queries: Pick<ReadQueries, "report">,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): Promise<VNode | null> {
  const reports = await current(queries).catch((error: unknown) => {
    console.error("the reports block did not load", error);
    return [];
  });
  if (reports.length === 0) return null;
  return (
    <Reports
      title={t("reports.title")}
      note={t("reports.note")}
      tiles={reports.map((report) => ({
        kind: report.kind,
        name: t(NAME[report.kind]),
        period: periodLabel(report.kind, report.period, lang, t),
        figures: t(report.complete ? "reports.tile.figures" : "reports.tile.figures.open", {
          count: report.waveCount,
          formed: report.formedCount,
        }),
        href: pathIn(reportPath(report.kind, report.period), lang, meta),
        action: t(ACTION[report.kind]),
        waves: report.waves.map((wave) => ({
          title: titleOf(wave, lang),
          height: wave.peak,
          isNew: wave.formed,
        })),
      }))}
    />
  );
}

/**
 * A report's archive as the list beside it (owner, 2026-12-21, "A + C"):
 * its periods, newest first, in groups of a month (days and weeks, by the
 * month a week begins in) or of a year (months), each with its day or
 * month and its lead's title. Null when it names no other period.
 */
export function archiveOf(
  report: Pick<Report, "kind" | "period" | "archive">,
  lang: Language,
  t: Translate,
  href: (period: string) => string,
): ArchiveGroup[] | null {
  if (!report.archive.some((e) => e.period !== report.period)) return null;
  const { kind } = report;
  const groups: { key: string; label: string; items: ReportArchiveItem[] }[] = [];
  for (const entry of report.archive) {
    const first = kind === "monthly" ? `${entry.period}-01` : entry.period;
    const key = kind === "monthly" ? first.slice(0, 4) : first.slice(0, 7);
    let group = groups[groups.length - 1];
    if (group?.key !== key) {
      group = {
        key,
        label: format(
          lang,
          kind === "monthly" ? { year: "numeric" } : { year: "numeric", month: "long" },
          noon(first),
        ),
        items: [],
      };
      groups.push(group);
    }
    const title = entry.lead === null ? undefined : titleOf(entry.lead, lang);
    group.items.push({
      href: href(entry.period),
      number: String(Number(kind === "monthly" ? first.slice(5, 7) : first.slice(8, 10))),
      note:
        kind === "daily"
          ? format(lang, { weekday: "short" }, noon(first))
          : kind === "weekly"
            ? t("reports.archive.to", {
                day: format(lang, { month: "short", day: "numeric" }, noon(first) + 6 * DAY_MS),
              })
            : format(lang, { month: "short" }, noon(first)),
      ...(title === undefined ? {} : { title }),
      current: entry.period === report.period,
    });
  }
  return groups.map(({ label, items }) => ({
    label,
    count:
      items.length === 1
        ? t("reports.archive.count.one")
        : t("reports.archive.count", { count: items.length }),
    items,
  }));
}

type ArchiveGroup = { label: string; count: string; items: ReportArchiveItem[] };

const notFound = () => new Response("not found", { status: 404 });

/** `/reports`: the three current reports. */
export async function reportsPage(ctx: RouteContext): Promise<RouteResult> {
  const [meta, edition] = await Promise.all([ctx.queries.siteMeta(), ctx.queries.edition()]);
  const t = translator(ctx.lang);
  const title = `${t("reports.title")} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description: t("meta.reports", { site: meta.siteName }),
    node: { "@type": "CollectionPage" },
  });
  const tiles = await reportTiles(ctx.queries, meta, ctx.lang, t);
  return {
    document: (
      <Document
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
        <main class="page" id={MAIN_ID} tabIndex={-1}>
          <PageHero title={t("reports.page.title")} text={t("reports.page.text")} />
          {tiles ?? <EmptyState title={t("empty.title")} text={t("reports.none")} />}
        </main>
        {siteFooter(ctx, meta)}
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
  const name = t(NAME[report.kind]);
  const period = periodLabel(report.kind, report.period, ctx.lang, t);
  const heading = t("reports.heading", { name });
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
  const parts = layout(report.waves);
  if (parts.lead === undefined) return notFound();
  const item = (wave: Report["waves"][number]): ReportItem => {
    const body = wave.summaries.find((s) => s.lang === ctx.lang);
    const counts =
      wave.sourceCount > 0
        ? t("mosaic.meta", { sources: wave.sourceCount, echoes: wave.echoCount })
        : "";
    const formed = wave.formed ? t(FORMED[report.kind]) : "";
    return {
      href: pathIn(topicPath(wave.slug), ctx.lang, meta),
      title: wave.headlines.find((h) => h.lang === ctx.lang) ?? titleOf(wave, ctx.lang),
      height: wave.peak,
      isNew: wave.formed,
      meta:
        formed !== "" && counts !== ""
          ? t("reports.item.formed", { formed, meta: counts })
          : formed || counts,
      // The summary in the page's language only.
      ...(body === undefined ? {} : { summary: body }),
      ...(meta.newsImages ? { image: newsImage({ ...wave, height: wave.peak }, t) } : {}),
    };
  };
  const counted = (n: number) =>
    t(n === 1 ? "categories.count.one" : "categories.count", { count: n });
  /**
   * The picture beside a guide paragraph (owner, 2026-12-21): the news
   * image of the first wave it cites that has one and that no paragraph
   * above, the lead or a highlight shows yet; else such a wave's own
   * picture; else none. Code chooses it, never the model.
   */
  const paragraphImage = (slugs: readonly string[]) => {
    if (!meta.newsImages) return {};
    const cited = slugs.flatMap((slug) => {
      const wave = bySlug.get(slug);
      return wave === undefined || pictured.has(slug) ? [] : [wave];
    });
    const wave = cited.find((w) => w.image !== null) ?? cited[0];
    if (wave === undefined) return {};
    pictured.add(wave.slug);
    return { image: newsImage({ ...wave, height: wave.peak }, t) };
  };
  // The guide in the page's language only, each paragraph with the waves it cites.
  const written = report.guide?.texts.find((x) => x.lang === ctx.lang);
  const bySlug = new Map(report.waves.map((w) => [w.slug, w]));
  const pictured = new Set([parts.lead, ...parts.highlights].map((w) => w.slug));
  const guide =
    report.guide === null || written === undefined
      ? null
      : {
          label: t("reports.guide"),
          headline: written.title,
          lang: written.lang,
          refsLabel: t("reports.guide.refs"),
          paragraphs: written.paragraphs.map((p) => ({
            text: p.text,
            ...paragraphImage(p.waves),
            // A cited wave the report no longer lists has no link.
            refs: p.waves.flatMap((slug) => {
              const wave = bySlug.get(slug);
              if (wave === undefined) return [];
              const title = titleOf(wave, ctx.lang);
              return [
                {
                  href: pathIn(topicPath(slug), ctx.lang, meta),
                  label: title.text,
                  lang: title.lang,
                },
              ];
            }),
          })),
          note: t("reports.guide.note", {
            at: new Intl.DateTimeFormat(ctx.lang, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
              timeZone: meta.timeZone,
            }).format(Date.parse(report.guide.at)),
          }),
        };
  const archive = archiveOf(report, ctx.lang, t, (p) => at(p));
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
        <main class="page" id={MAIN_ID} tabIndex={-1}>
          <PageHero
            title={heading}
            text={`${figures(report, period, t)} ${t("reports.rule")}`}
            filters={{
              label: t("reports.kinds"),
              items: KINDS.map((k) => ({
                // The page's own kind keeps its period; another kind shows its latest.
                href: k === report.kind ? at(report.period) : at(undefined, k),
                label: t(NAME[k]),
                current: k === report.kind,
              })),
            }}
          />
          <ReportIssue
            name={t("reports.issue", { name, period })}
            {...(guide === null ? {} : { guide })}
            lead={{
              ...item(parts.lead),
              // The lead's image is on the first screen: loaded at once.
              ...(meta.newsImages
                ? { image: newsImage({ ...parts.lead, height: parts.lead.peak }, t, true) }
                : {}),
              label: t("reports.lead"),
              heightLabel: t("reports.peak"),
            }}
            {...(parts.highlights.length === 0
              ? {}
              : {
                  highlights: {
                    title: t("reports.highlights"),
                    items: parts.highlights.map(item),
                  },
                })}
            contents={{ title: t("reports.contents"), label: t("reports.contents.label") }}
            {...(launchItems.length === 0
              ? {}
              : {
                  launches: {
                    // Not `section-<key>`: a category may be named "launches".
                    id: "report-launches",
                    name: t("launches.name"),
                    count:
                      launchItems.length === 1
                        ? t("launches.count.one")
                        : t("launches.count", { count: launchItems.length }),
                    items: launchItems,
                  },
                })}
            sections={[...parts.sections].map(([key, waves]) => ({
              id: sectionId(key),
              name: key === OTHER ? t("reports.other") : categoryName(key, t),
              count: counted(waves.length),
              items: waves.map(item),
            }))}
            {...(parts.briefs.length === 0
              ? {}
              : {
                  briefs: {
                    id: sectionId(BRIEFS),
                    title: t("reports.briefs"),
                    note:
                      parts.briefs.length === 1
                        ? t("reports.briefs.note.one")
                        : t("reports.briefs.note", { count: parts.briefs.length }),
                    items: parts.briefs.map((wave) => ({
                      href: pathIn(topicPath(wave.slug), ctx.lang, meta),
                      title: titleOf(wave, ctx.lang),
                      height: wave.peak,
                      isNew: wave.formed,
                    })),
                  },
                })}
            {...(archive === null
              ? {}
              : {
                  archive: {
                    title: t("reports.archive"),
                    toggle: t("reports.archive.toggle", { period }),
                    groups: archive,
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
        {siteFooter(ctx, meta)}
      </Document>
    ),
  };
}
