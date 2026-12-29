/** @jsxImportSource dicranum */
/**
 * The sources page, `/sources` (boards 15 and 16), and a source group's own
 * page, `/sources/<group>` (boards 22 and 23), issue 136. Both read the
 * read contracts' `sources()` and `source(groupId)` only; nothing here
 * writes or names a source the read model did not give.
 *
 * A status is words (SourceRow README): Healthy, Slow since…, Failing
 * since…, Paused, or Not scanned yet. A problem says since when, as a time
 * when it began on the day of the site's last run, else with its date.
 * The bars are each group's echoes over the last 14 days, against the most
 * in its own list (first-hand or relaying).
 *
 * A group's page ends with "Who is inside", the names of what it reads
 * (`memberNames`), all of which count as one source (invariant 3).
 *
 * A group id the read model does not know is a 404.
 */
import type {
  EchoItem,
  Edition,
  Language,
  LocalizedText,
  SiteMeta,
  SourceDetail,
  SourceGroup,
  SourceList as SourceListData,
} from "@bd/contracts";
import { kindOf, PageHero, SourceList, type SourceListRow } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext, RouteResult } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { echoCountText, webUrl } from "./clippings.tsx";
import { stampDate } from "./dates.ts";
import { plainTitle } from "./echo-title.ts";
import { siteFooter } from "./footer.tsx";
import { dayIn, headline } from "./front.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { localTime, pageStrip } from "./strip.tsx";
import { topicPath } from "./topic.tsx";

export const SOURCES_PATH = "/sources";
/** The data page, which lists the sources (owner, 2026-12-28), and where on it. */
export const DATA_PATH = "/data";
export const SOURCES_ID = "sources";

const pad = (n: number) => String(n).padStart(2, "0");

/** A slot ("20261119T0500", UTC) as an instant. */
export function slotInstant(slot: string): string {
  const [, y, mo, d, h, mi] = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(slot) ?? [];
  return `${y}-${mo}-${d}T${h}:${mi}:00Z`;
}

/**
 * An instant as a status or a scan names it, in the site's time zone: the
 * time alone ("11:00") on `today`'s calendar day, else with its date
 * ("Nov 18, 23:00").
 */
export function clock(at: string, today: string | null, timeZone: string, t: Translate): string {
  const local = localTime(new Date(at), timeZone);
  const time = `${pad(local.hour)}:${pad(local.minute)}`;
  if (today !== null && dayIn(at, timeZone) === today) return time;
  return t("topic.time", { month: t(`month.short.${local.month}`), day: local.day, time });
}

/** A group's status in words, and whether it is a problem (SourceRow README). */
export function statusText(
  status: SourceGroup["status"],
  today: string | null,
  timeZone: string,
  t: Translate,
): { text: string; problem: boolean } {
  switch (status.state) {
    case "late":
    case "failing":
      return {
        text: t(`sources.status.${status.state}`, {
          time: clock(status.since, today, timeZone, t),
        }),
        problem: true,
      };
    default:
      return { text: t(`sources.status.${status.state}`), problem: false };
  }
}

/** A text in the page's language, else the first given. */
function inLanguage(texts: readonly LocalizedText[], lang: Language): LocalizedText {
  return texts.find((x) => x.lang === lang) ?? (texts[0] as LocalizedText);
}

/** The day the site's last run was on, which a status's time is told against. */
const lastRunDay = (meta: SiteMeta) =>
  meta.lastRunAt === null ? null : dayIn(meta.lastRunAt, meta.timeZone);

const tileOf = (group: SourceGroup, t: Translate) =>
  group.role === "first_hand"
    ? { fill: "solid" as const, kind: kindOf(group.category), label: t("source.started") }
    : { fill: "outline" as const, kind: kindOf(group.category), label: t("source.later") };

export function sourceRow(
  group: SourceGroup,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): SourceListRow {
  return {
    name: group.name,
    description: inLanguage(group.description, lang),
    tile: tileOf(group, t),
    count: echoCountText(group.echoes14d, t),
    echoes: group.echoes14d,
    status: statusText(group.status, lastRunDay(meta), meta.timeZone, t),
  };
}

/** The header's sentence: how many groups reported at the last scan. */
export function sourcesText(list: SourceListData, meta: SiteMeta, t: Translate): string {
  const total = list.groups.length;
  if (list.lastSlot === null) return t("sources.text.none", { total });
  const at = slotInstant(list.lastSlot);
  const local = localTime(new Date(at), meta.timeZone);
  const time = `${pad(local.hour)}:${pad(local.minute)}`;
  return t("sources.text", { reporting: list.reporting, total, time });
}

export function sourcesShell(
  ctx: RouteContext,
  meta: SiteMeta,
  edition: Edition | null,
  title: string,
  description: string,
  main: JSX.Element,
  /** The page draws dicranum's components (the data page). */
  dicranum = false,
): JSX.Element {
  const full = `${title} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title: full,
    description,
    node: { "@type": "CollectionPage" },
  });
  return (
    <Document
      sheet
      lang={ctx.lang}
      skip={translator(ctx.lang)("skip.main")}
      title={full}
      head={languages.head}
      data={languages.data}
      {...(dicranum ? { dicranum: true as const } : {})}
    >
      {pageMasthead({
        lang: ctx.lang,
        site: meta,
        here: ctx.url.origin,
        current: "data",
        name: meta.siteName,
        strip: pageStrip(ctx, meta, edition, languages.menu),
      })}
      <main class="page" id={MAIN_ID} tabindex={-1}>
        {main}
      </main>
      {siteFooter(ctx, meta, edition)}
    </Document>
  );
}
