/** @jsxImportSource dicranum */
import type {
  Edition,
  Language,
  LocalizedText,
  SiteMeta,
  SourceGroup,
  SourceList as SourceListData,
} from "@bd/contracts";
import { kindOf, type SourceListRow } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import type { RouteContext } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { echoCountText } from "./clippings.tsx";
import { siteFooter } from "./footer.tsx";
import { dayIn } from "./front.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { localTime, pageStrip } from "./strip.tsx";

export const SOURCES_PATH = "/sources";
export const DATA_PATH = "/data";
export const SOURCES_ID = "sources";

const pad = (n: number) => String(n).padStart(2, "0");

export function slotInstant(slot: string): string {
  const [, y, mo, d, h, mi] = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(slot) ?? [];
  return `${y}-${mo}-${d}T${h}:${mi}:00Z`;
}

export function clock(at: string, today: string | null, timeZone: string, t: Translate): string {
  const local = localTime(new Date(at), timeZone);
  const time = `${pad(local.hour)}:${pad(local.minute)}`;
  if (today !== null && dayIn(at, timeZone) === today) return time;
  return t("topic.time", { month: t(`month.short.${local.month}`), day: local.day, time });
}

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

function inLanguage(texts: readonly LocalizedText[], lang: Language): LocalizedText {
  return texts.find((x) => x.lang === lang) ?? (texts[0] as LocalizedText);
}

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
