/** @jsxImportSource preact */
/**
 * The blocks under the front page's news (owner, 2026-12-22; `FrontBlocks`
 * in `@bd/ui`): the waves this site had before the mainstream press, the
 * report's guide, the week's tallest waves, the top wave of each section
 * and the new launches. Each says what the data already says: hours, peaks
 * and order are the read contracts', and a block with nothing in it is left
 * out. An earlier edition's page has only what belongs to that run: the
 * early waves and the launches.
 */
import type { Edition, Language, RankRow, ReadQueries, Report, SiteMeta } from "@bd/contracts";
import { FrontBlocks, type FrontBlocksProps } from "@bd/ui/patterns";
import type { VNode } from "preact";
import { pathIn } from "../languages.ts";
import type { Translate } from "../strings/index.ts";
import { byCategory, categoryName, sectionId } from "./categories.tsx";
import { shortTitle } from "./front.tsx";
import { KIND_NAME, KINDS, reportPath, titleOf } from "./reports.tsx";
import { firstSentence } from "./sentence.ts";
import { topicPath } from "./topic.tsx";

/** How many items each block shows: the design's rows. */
const EARLY = 4;
const GUIDE_PARAGRAPHS = 2;
const GUIDE_WAVES = 4;
const WEEK = 5;
const LAUNCHES = 6;

/** The reports the blocks read: today's and this week's; each null when it has no wave or did not load. */
export interface FrontReports {
  daily: Report | null;
  weekly: Report | null;
}

/** The reports for the blocks. The front page stands without them, so a failed read is not an error. */
export async function frontReports(queries: Pick<ReadQueries, "report">): Promise<FrontReports> {
  const read = (kind: "daily" | "weekly", limit: number) =>
    queries.report({ kind, limit }).catch((error: unknown) => {
      console.error(`the front page's ${kind} report did not load`, error);
      return null;
    });
  const [daily, weekly] = await Promise.all([read("daily", 1), read("weekly", WEEK)]);
  return { daily, weekly };
}

type Href = (row: RankRow) => string;

/** The waves seen here at least an hour before the first mainstream outlet, the longest first. */
function early(edition: Edition, lang: Language, t: Translate, href: Href) {
  const items = edition.ranking
    .map((row) => ({ row, hours: Math.round(row.event?.leadHours ?? 0) }))
    .filter(({ hours }) => hours >= 1)
    .sort((a, b) => b.hours - a.hours || a.row.rank - b.row.rank)
    .slice(0, EARLY)
    .map(({ row, hours }) => ({ href: href(row), hours, title: shortTitle(row, lang) }));
  return items.length === 0
    ? {}
    : { early: { title: t("early.title"), unit: t("early.unit"), items } };
}

/**
 * The guide of today's report, else of the week's, in the page's language:
 * its headline, and the first sentence of the paragraphs that are about
 * waves on the page other than the lead, with those waves. With no guide,
 * the reports' own name over the links to them.
 */
function guide(
  edition: Edition,
  reports: FrontReports,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
  href: Href,
): Pick<FrontBlocksProps, "guide"> {
  if (reports.daily === null && reports.weekly === null) return {};
  const text = [reports.daily, reports.weekly]
    .map((report) => report?.guide?.texts.find((x) => x.lang === lang))
    .find((x) => x !== undefined);
  const lead = edition.ranking[0]?.slug;
  const bySlug = new Map(edition.ranking.map((row) => [row.slug, row]));
  const paragraphs = (text?.paragraphs ?? [])
    .map((p) => ({
      text: { text: firstSentence(p.text, lang), lang },
      waves: p.waves
        .flatMap((slug) => bySlug.get(slug) ?? [])
        .filter((row) => row.slug !== lead)
        .slice(0, GUIDE_WAVES)
        .map((row) => ({ href: href(row), height: row.height, title: shortTitle(row, lang) })),
    }))
    .filter((p) => p.waves.length > 0)
    .slice(0, GUIDE_PARAGRAPHS);
  return {
    guide: {
      title: { text: text?.title ?? t("reports.title"), lang },
      label: t("reports.title"),
      links: KINDS.map((kind) => ({
        href: pathIn(reportPath(kind), lang, meta),
        text: t(KIND_NAME[kind]),
      })),
      paragraphs,
    },
  };
}

function week(weekly: Report | null, meta: SiteMeta, lang: Language, t: Translate) {
  if (weekly === null || weekly.waves.length === 0) return {};
  return {
    week: {
      title: t("week.title"),
      items: weekly.waves.slice(0, WEEK).map((wave) => ({
        href: pathIn(topicPath(wave.slug), lang, meta),
        height: wave.peak,
        title: titleOf(wave, lang),
      })),
    },
  };
}

/** The tallest wave of each category; its item is where the section bar's link leads. */
function sections(edition: Edition, lang: Language, t: Translate, href: Href) {
  const items = [...byCategory(edition.ranking)].flatMap(([key, [top]]) =>
    top === undefined
      ? []
      : [
          {
            id: sectionId(key),
            name: categoryName(key, t),
            href: href(top),
            title: shortTitle(top, lang),
          },
        ],
  );
  return items.length === 0 ? {} : { sections: { title: t("sections.title"), items } };
}

/** The new launches (新品), in the order code ranked them; their anchor is the section bar's. */
function launches(edition: Edition, lang: Language, t: Translate) {
  if (edition.launches.length === 0) return {};
  return {
    launches: {
      id: "band-launches",
      title: t("launches.name"),
      items: edition.launches.slice(0, LAUNCHES).map((launch) => {
        const note = launch.notes.find((n) => n.lang === lang);
        return {
          href: launch.url,
          title: launch.sourceHeadline,
          ...(note === undefined ? {} : { note }),
          meta:
            launch.heat === null
              ? launch.groupName
              : t("launches.heat", { group: launch.groupName, heat: Math.round(launch.heat) }),
        };
      }),
    },
  };
}

/** The blocks of `edition`; `reports` on the latest front page only. Null when none has anything. */
export function frontBlocks(
  edition: Edition,
  reports: FrontReports | null,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
  href: Href,
): VNode | null {
  const props: FrontBlocksProps = {
    ...early(edition, lang, t, href),
    ...(reports === null
      ? {}
      : {
          ...guide(edition, reports, meta, lang, t, href),
          ...week(reports.weekly, meta, lang, t),
          ...sections(edition, lang, t, href),
        }),
    ...launches(edition, lang, t),
  };
  return Object.keys(props).length === 0 ? null : <FrontBlocks {...props} />;
}
