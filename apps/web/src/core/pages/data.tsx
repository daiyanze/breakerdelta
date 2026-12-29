/** @jsxImportSource dicranum */
/**
 * `/data`: the data page (owner, 2026-12-27 and 12-28). The waves of this
 * month and the one before as a table to narrow and sort, two charts and a
 * cross table of the same rows, and what the last month's echoes of those
 * waves say of the source groups (`coverage`, `deskEchoes`) (`DataDesk`, drawn with dicranum, ADR 0046),
 * then the sources, which had a page of their own until the owner merged
 * them in here. The rows are the two monthly reports' waves
 * (`data-rows.ts`): the read contracts as they are, so at most
 * `REPORT_WAVES_MAX` waves a month, the tallest.
 */
import { type Coverage, type Language, REPORT_WAVES_MAX, type SourceGroup } from "@bd/contracts";
import {
  DataDesk,
  type DataDeskEchoes,
  type DataDeskProps,
  type DataDeskRow,
  PageHero,
  SourceList,
} from "@bd/ui/patterns";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { STRINGS, type StringKey, type Translate, translator } from "../strings/index.ts";
import { categoryName, NAMES } from "./categories.ts";
import { deskRows } from "./data-rows.ts";
import { stampDate } from "./dates.ts";
import { dicranumWords } from "./dicranum-words.ts";
import { dayIn, headline } from "./front.tsx";
import { SOURCES_ID, sourceRow, sourcesShell, sourcesText } from "./sources.tsx";
import { topicPath } from "./topic.tsx";

/** Everything the desk says, in the page's language. */
export function deskWords(
  lang: Language,
  t: Translate,
): Omit<DataDeskProps, "id" | "rows" | "echoes"> {
  // Unfilled: the desk fills a `{name}` in the browser, as the reader narrows the rows.
  const raw = STRINGS[lang];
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
    fronts: { name: t("data.fronts"), note: t("data.fronts.note") },
    surges: {
      name: t("data.surges"),
      note: t("data.surges.note"),
      times: raw["data.surges.times"],
      none: t("data.surges.none"),
    },
    reach: {
      field: t("data.field.group"),
      most: {
        name: t("data.most"),
        note: t("data.most.note"),
        figure: raw["data.most.figure"],
      },
      early: {
        name: t("data.early"),
        note: t("data.early.note"),
        figure: raw["data.early.figure"],
        none: t("data.early.none"),
      },
      warm: {
        name: t("data.warm"),
        note: t("data.warm.note"),
        step: raw["data.warm.step"],
        share: t("data.warm.share"),
      },
      spread: {
        name: t("data.spread"),
        note: t("data.spread.note"),
        figure: raw["data.spread.figure"],
        none: t("data.spread.none"),
      },
      spark: t("data.column.spark"),
    },
    named: {
      field: t("data.field.company"),
      most: {
        name: t("data.named"),
        note: t("data.named.note"),
        figure: raw["data.most.figure"],
      },
      shift: {
        name: t("data.shift"),
        note: t("data.shift.note"),
        figure: raw["data.shift.figure"],
        none: t("data.shift.none"),
      },
    },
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
    words: dicranumWords(lang),
  };
}

/**
 * The echoes of the page's waves as the desk reads them: names once, then
 * a row of indexes per echo, so a month of them stays a small part of the
 * page. An echo of a wave the table does not list is left out, as is one of
 * a group the source list no longer names. Pure.
 */
export function deskEchoes(
  coverage: Coverage | null,
  rows: readonly DataDeskRow[],
  groups: readonly Pick<SourceGroup, "id" | "name">[],
  day: (instant: string) => string,
  lang: Language = "en",
): DataDeskEchoes | undefined {
  if (coverage === null) return undefined;
  const slugAt = new Map(rows.map((r, i) => [r.slug, i]));
  const named = new Map(groups.map((g) => [g.id, g.name]));
  const used: { id: string; name: string }[] = [];
  const groupAt = new Map<string, number>();
  const days: string[] = [];
  const dayAt = new Map<string, number>();
  const place = (map: Map<string, number>, key: string, add: () => void) => {
    let at = map.get(key);
    if (at === undefined) {
      at = map.size;
      map.set(key, at);
      add();
    }
    return at;
  };
  // A company by the name its readers use (owner, 2026-12-29): the Chinese one in Chinese, the English one elsewhere.
  const companyName = new Map(
    coverage.companies.map((c) => [
      c.id,
      lang === "zh" ? (c.zh ?? c.name) : lang === "zh-Hant" ? (c.zhHant ?? c.zh ?? c.name) : c.name,
    ]),
  );
  const companies: { id: string; name: string }[] = [];
  const companyAt = new Map<string, number>();
  const out: DataDeskEchoes["rows"][number][] = [];
  for (const echo of coverage.echoes) {
    const slug = slugAt.get(echo.slug);
    const name = named.get(echo.groupId);
    const at = Date.parse(echo.firstSeenAt);
    if (slug === undefined || name === undefined || Number.isNaN(at)) continue;
    const on = day(echo.firstSeenAt);
    const said = echo.companies.flatMap((id) => {
      const its = companyName.get(id);
      return its === undefined
        ? []
        : [place(companyAt, id, () => companies.push({ id, name: its }))];
    });
    const row = [
      slug,
      place(groupAt, echo.groupId, () => used.push({ id: echo.groupId, name })),
      Math.floor(at / 60_000),
      place(dayAt, on, () => days.push(on)),
    ] as const;
    out.push(said.length === 0 ? row : [...row, said]);
  }
  if (out.length === 0) return undefined;
  return {
    slugs: rows.map((r) => r.slug),
    groups: used,
    days,
    companies,
    rows: out,
  };
}

export async function dataPage(ctx: RouteContext): Promise<{ document: JSX.Element }> {
  const month = (period?: string) =>
    ctx.queries.report({
      kind: "monthly",
      ...(period === undefined ? {} : { period }),
      limit: REPORT_WAVES_MAX,
    });
  const [meta, edition, list, latest, coverage] = await Promise.all([
    ctx.queries.siteMeta(),
    ctx.queries.edition(),
    ctx.queries.sources(),
    month(),
    ctx.queries.coverage(),
  ]);
  const before = latest === null || latest.earlier === null ? null : await month(latest.earlier);
  const t = translator(ctx.lang);
  const rows = deskRows([latest, before], {
    title: (wave) => headline(wave, ctx.lang),
    href: (wave) => pathIn(topicPath(wave.slug), ctx.lang, meta),
    day: (instant) => dayIn(instant, meta.timeZone),
  });
  const echoes = deskEchoes(
    coverage,
    rows,
    list.groups,
    (at) => dayIn(at, meta.timeZone),
    ctx.lang,
  );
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
        <DataDesk
          id="desk"
          rows={rows}
          {...(echoes === undefined ? {} : { echoes })}
          {...deskWords(ctx.lang, t)}
          heading={{
            page: t("colophon.page", { n: Object.keys(NAMES).length + 3 }),
            title: t("nav.data"),
            note: text,
          }}
        />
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
