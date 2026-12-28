/** @jsxImportSource dicra */
/**
 * `/data`: the data page (owner, 2026-12-27 and 12-28). The waves of this
 * month and the one before as a table to narrow and sort, two charts and a
 * cross table of the same rows (`DataDesk`, drawn with dicra, ADR 0046),
 * then the sources, which had a page of their own until the owner merged
 * them in here. The rows are the two monthly reports' waves
 * (`data-rows.ts`): the read contracts as they are, so at most
 * `REPORT_WAVES_MAX` waves a month, the tallest.
 */
import { type Language, REPORT_WAVES_MAX, type SourceGroup } from "@bd/contracts";
import { DataDesk, type DataDeskProps, PageHero, SourceList } from "@bd/ui/patterns";
import type { JSX } from "dicra/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { STRINGS, type StringKey, type Translate, translator } from "../strings/index.ts";
import { categoryName, NAMES } from "./categories.ts";
import { deskRows } from "./data-rows.ts";
import { stampDate } from "./dates.ts";
import { dayIn, headline } from "./front.tsx";
import { SOURCES_ID, sourceRow, sourcesShell, sourcesText } from "./sources.tsx";
import { topicPath } from "./topic.tsx";

/** The page's language as dicra's parts name months and write numbers. */
const LOCALE: Readonly<Record<string, string>> = { zh: "zh-Hans" };

const WORDS = [
  "rows",
  "page",
  "empty",
  "none",
  "first",
  "previous",
  "next",
  "last",
  "size",
  "all",
  "from",
  "to",
  "anyDate",
  "search",
  "noMatch",
  "clear",
  "clearAll",
  "remove",
  "previousMonth",
  "nextMonth",
  "previousYear",
  "nextYear",
  "numbers",
  "nothing",
] as const;

/** Everything the desk says, in the page's language. */
export function deskWords(lang: Language, t: Translate): Omit<DataDeskProps, "id" | "rows"> {
  // Unfilled: the desk fills a `{name}` in the browser, as the reader narrows the rows.
  const raw = STRINGS[lang];
  const words = Object.fromEntries(
    WORDS.map((w) => [w, raw[`data.words.${w}` satisfies StringKey]]),
  ) as Record<(typeof WORDS)[number], string>;
  return {
    categories: Object.keys(NAMES).map((key) => ({ key, label: categoryName(key, t) })),
    uncategorized: t("sheet.other"),
    fields: {
      name: t("data.fields"),
      day: t("data.field.day"),
      category: t("data.field.category"),
      query: t("data.field.query"),
      placeholder: t("data.field.query.hint"),
    },
    count: raw["data.count"],
    table: {
      name: t("data.table"),
      title: t("data.column.title"),
      category: t("data.column.category"),
      peak: t("data.column.peak"),
      day: t("data.column.day"),
      sources: t("data.column.sources"),
      echoes: t("data.column.echoes"),
    },
    charts: {
      byDay: t("data.chart.day"),
      byCategory: t("data.chart.category"),
      day: t("data.axis.day"),
      category: t("data.column.category"),
    },
    cross: {
      name: t("data.cross"),
      across: t("data.cross.across"),
      measure: t("data.cross.measure"),
      week: t("data.cross.week"),
      day: t("data.cross.day"),
      total: t("data.total"),
    },
    measures: {
      waves: t("data.measure.waves"),
      echoes: t("data.measure.echoes"),
      sources: t("data.measure.sources"),
      peak: t("data.measure.peak"),
    },
    words: { ...words, locale: LOCALE[lang] ?? lang, total: t("data.total") },
  };
}

export async function dataPage(ctx: RouteContext): Promise<{ document: JSX.Element }> {
  const month = (period?: string) =>
    ctx.queries.report({
      kind: "monthly",
      ...(period === undefined ? {} : { period }),
      limit: REPORT_WAVES_MAX,
    });
  const [meta, edition, list, latest] = await Promise.all([
    ctx.queries.siteMeta(),
    ctx.queries.edition(),
    ctx.queries.sources(),
    month(),
  ]);
  const before = latest === null || latest.earlier === null ? null : await month(latest.earlier);
  const t = translator(ctx.lang);
  const rows = deskRows([latest, before], {
    title: (wave) => headline(wave, ctx.lang),
    href: (wave) => pathIn(topicPath(wave.slug), ctx.lang, meta),
    day: (instant) => dayIn(instant, meta.timeZone),
  });
  const days = rows.map((r) => r.day).sort();
  const date = (day: string) => stampDate(`${day}T00:00:00Z`, ctx.lang, "UTC");
  const text =
    rows.length === 0
      ? t("data.text.none")
      : t(rows.length === 1 ? "data.text.one" : "data.text.other", {
          count: rows.length,
          from: date(days[0] as string),
          to: date(days[days.length - 1] as string),
        });
  const groups = (role: SourceGroup["role"]) =>
    list.groups.filter((g) => g.role === role).map((g) => sourceRow(g, meta, ctx.lang, t));
  const started = groups("first_hand");
  const spread = groups("relaying");
  return {
    document: sourcesShell(
      ctx,
      meta,
      edition,
      t("nav.data"),
      t("meta.data", { site: meta.siteName }),
      <>
        <PageHero title={t("data.title")} text={text} />
        <DataDesk id="desk" rows={rows} {...deskWords(ctx.lang, t)} />
        <div id={SOURCES_ID}>
          <PageHero level={2} title={t("sources.title")} text={sourcesText(list, meta, t)} />
        </div>
        {started.length === 0 ? null : (
          <SourceList
            id="started"
            name={t("sources.started.name")}
            note={t("sources.started.note")}
            rows={started}
          />
        )}
        {spread.length === 0 ? null : (
          <SourceList
            id="spread"
            name={t("sources.spread.name")}
            note={t("sources.spread.note")}
            rows={spread}
          />
        )}
      </>,
      true,
    ),
  };
}
