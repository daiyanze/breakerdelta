/** @jsxImportSource dicranum */
/**
 * The archive before 1.0 (ADR 0029, item 9) as newspaper pages (owner's
 * prototype, 2026-12-29): the old editions the import brought in.
 * `/archive` lists every day with one, by month, each with its first
 * titles; `/archive/<YYYY-MM-DD>` is that day's page, its entries numbered,
 * each an imported topic as it was titled in that edition, with one
 * sentence of its old text, linked to its page (`OldIssues`). Nothing
 * measured is shown: no height, rank or count of sources.
 *
 * A day with no old edition goes on to the nearest one inside the
 * archive's span; a value that is not a day is not found.
 */
import { type Archive, DaySchema, type Language, type SiteMeta } from "@bd/contracts";
import { type OldDay, OldIssues, type OldIssuesProps, PageHero } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext, RouteResult } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { ARCHIVE_PATH, archiveDayPath } from "./archive-path.ts";
import { localClock } from "./clock.ts";
import { siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { REPORTS_PATH } from "./reports-path.ts";
import { firstSentence } from "./sentence.ts";
import { pageStrip } from "./strip.tsx";
import { topicPath } from "./topic.tsx";

export { ARCHIVE_PATH, archiveDayPath };

/** A calendar day as the page's language writes it: "Nov 20". */
function dayLabel(day: string, lang: Language): string {
  return new Intl.DateTimeFormat(lang, { month: "short", day: "numeric", timeZone: "UTC" }).format(
    Date.parse(`${day}T12:00:00Z`),
  );
}

/**
 * The day to send a missing day to: the first later day with an old
 * edition, else the last earlier one, but only inside the archive's span.
 * `days` is newest first.
 */
export function nearestDay(days: readonly { day: string }[], day: string): string | undefined {
  const oldest = days.at(-1)?.day;
  const newest = days[0]?.day;
  if (oldest === undefined || newest === undefined || day < oldest || day > newest) {
    return undefined;
  }
  return [...days].reverse().find((d) => d.day > day)?.day ?? days.find((d) => d.day < day)?.day;
}

/** A text in the page's language, else the first one there is. */
function textIn<T extends { lang: string; text: string }>(texts: readonly T[], lang: Language): T {
  return texts.find((t) => t.lang === lang) ?? (texts[0] as T);
}

/** A day's parts, read as a calendar day (no time zone moves it). */
function partsOf(day: string) {
  const at = new Date(`${day}T12:00:00Z`);
  return {
    month: at.getUTCMonth() + 1,
    date: at.getUTCDate(),
    weekday: at.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6,
  };
}

/** A day in full: "November 28", "11月28日". */
function longDay(day: string, lang: Language): string {
  return new Intl.DateTimeFormat(lang, { month: "long", day: "numeric", timeZone: "UTC" }).format(
    Date.parse(`${day}T12:00:00Z`),
  );
}

const topics = (count: number, t: Translate) =>
  t(count === 1 ? "archive.topics.one" : "archive.topics.other", { count });

/** The list of days, by month, newest first. */
export function archiveMonths(
  days: Archive["days"],
  lang: Language,
  meta: SiteMeta,
  t: Translate,
): NonNullable<OldIssuesProps["months"]> {
  const months: { key: string; name: string; days: OldDay[] }[] = [];
  for (const d of days) {
    const { month, date, weekday } = partsOf(d.day);
    const key = d.day.slice(0, 7);
    let found = months.find((m) => m.key === key);
    if (found === undefined) {
      found = { key, name: t(`month.short.${month as 1}`), days: [] };
      months.push(found);
    }
    const [first, ...more] = d.leads.map((texts) => textIn(texts, lang));
    found.days.push({
      href: pathIn(archiveDayPath(d.day), lang, meta),
      day: String(date),
      weekday: t(`weekday.${weekday}`),
      label: `${longDay(d.day, lang)} ${t(`weekday.${weekday}`)}`,
      ...(first === undefined ? {} : { title: first }),
      more,
      count: topics(d.appearances, t),
    });
  }
  return months.map(({ name, days: list }) => ({ name, days: list }));
}

/** One day's old editions: each entry titled as it was, with one sentence of its old text. */
export function archiveEditions(
  archive: Archive,
  lang: Language,
  meta: SiteMeta,
  t: Translate,
): NonNullable<OldIssuesProps["editions"]> {
  return archive.editions.map((edition) => ({
    name: localClock(edition.at, meta.timeZone).at,
    entries: edition.entries.map((entry) => {
      const body = entry.summaries.length === 0 ? undefined : textIn(entry.summaries, lang);
      const sentence = body === undefined ? "" : firstSentence(body.text, body.lang as Language);
      return {
        href: pathIn(topicPath(entry.slug), lang, meta),
        title: textIn(entry.headlines, lang),
        ...(body === undefined || sentence === ""
          ? {}
          : { summary: { text: sentence, lang: body.lang } }),
        tag: {
          text: t(entry.version === 1 ? "archive.tag.first" : "archive.tag.again"),
          first: entry.version === 1,
        },
      };
    }),
  }));
}

export async function archivePage(ctx: RouteContext): Promise<RouteResult> {
  const asked = ctx.params.day;
  if (asked !== undefined && !DaySchema.safeParse(asked).success) {
    return new Response("not found", { status: 404 });
  }
  const [meta, edition, archive] = await Promise.all([
    ctx.queries.siteMeta(),
    ctx.queries.edition(),
    ctx.queries.archive(asked === undefined ? {} : { day: asked }),
  ]);
  if (archive === null) {
    // A day inside the archive's span with no old edition: an old edition
    // published after midnight is filed under the next day, so its old
    // address (dated by its file) goes on to the nearest day that has one.
    const all = asked === undefined ? null : await ctx.queries.archive();
    const near = all === null ? undefined : nearestDay(all.days, asked as string);
    if (near === undefined) return new Response("not found", { status: 404 });
    const location = pathIn(archiveDayPath(near), ctx.lang, meta);
    return new Response(null, { status: 302, headers: { location } });
  }
  const t = translator(ctx.lang);
  const days = archive.days;
  const oldest = days.at(-1)?.day ?? archive.day;
  const newest = days[0]?.day ?? archive.day;
  const day = dayLabel(archive.day, ctx.lang);
  const title =
    asked === undefined
      ? `${t("archive.title")} · ${meta.siteName}`
      : `${t("archive.title")}, ${day} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description:
      asked === undefined
        ? t("archive.text", { first: dayLabel(oldest, ctx.lang), last: dayLabel(newest, ctx.lang) })
        : t("archive.meta", { day }),
    node: { "@type": "CollectionPage" },
  });
  const at = days.findIndex((d) => d.day === archive.day);
  const step = (d: { day: string } | undefined, kicker: string) =>
    d === undefined
      ? undefined
      : {
          href: pathIn(archiveDayPath(d.day), ctx.lang, meta),
          kicker,
          label: longDay(d.day, ctx.lang),
        };
  // `days` is newest first: the day before is the next in the list.
  const earlier = step(days[at + 1], t("archive.earlier"));
  const later = at > 0 ? step(days[at - 1], t("archive.later")) : undefined;
  const count = archive.editions.reduce((sum, e) => sum + e.entries.length, 0);
  const sheet: JSX.Element =
    asked === undefined ? (
      <>
        <PageHero
          title={t("archive.title")}
          text={t("archive.text", {
            first: dayLabel(oldest, ctx.lang),
            last: dayLabel(newest, ctx.lang),
          })}
        />
        <OldIssues
          back={{ href: pathIn(REPORTS_PATH, ctx.lang, meta), label: t("archive.back") }}
          months={archiveMonths(days, ctx.lang, meta, t)}
        />
      </>
    ) : (
      <OldIssues
        head={{
          back: { href: pathIn(ARCHIVE_PATH, ctx.lang, meta), label: t("archive.title") },
          title: longDay(archive.day, ctx.lang),
          note: t("archive.note", {
            weekday: t(`weekday.${partsOf(archive.day).weekday}`),
            count: t(count === 1 ? "archive.count.one" : "archive.count.other", { count }),
          }),
        }}
        lede={t("archive.lede")}
        editions={archiveEditions(archive, ctx.lang, meta, t)}
        {...(earlier === undefined && later === undefined
          ? {}
          : {
              pager: {
                label: t("archive.pager"),
                ...(earlier === undefined ? {} : { earlier }),
                ...(later === undefined ? {} : { later }),
              },
            })}
      />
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
          current: null,
          name: meta.siteName,
          strip: pageStrip(ctx, meta, edition, languages.menu),
        })}
        <main class="page" id={MAIN_ID} tabindex={-1}>
          {sheet}
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
  };
}
