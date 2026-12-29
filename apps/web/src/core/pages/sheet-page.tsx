/** @jsxImportSource dicranum */
/**
 * A newspaper page of an edition's waves (owner, 2026-12-27 and 28;
 * `FrontSheet` in `@bd/ui`): the front page's, and a section's. The waves
 * come in the ranking's order and every figure is the edition's own
 * (`RankRow`); `composeSheet` (`sheet.ts`) sets them in bands, and the
 * ones it leaves are the briefs, grouped by section. Nothing is decided
 * here but how the page is set.
 *
 * A wave is set as a module when it has a summary in the page's language
 * (an edition carries one for its first `EDITION_SUMMARIES` ranks); the
 * page's first wave always is. The summary's first sentence is the deck
 * and the rest the text, two sentences to a paragraph.
 */
import type { Edition, Language, RankRow, ReadQueries, SiteMeta } from "@bd/contracts";
import {
  FrontSheet,
  type FrontSheetBriefs,
  type FrontSheetProps,
  type FrontSheetStory,
} from "@bd/ui/patterns";
import type { JSX } from "dicranum/jsx-runtime";
import { API_PREFIX } from "../api.ts";
import type { Translate } from "../strings/index.ts";
import { categoryName } from "./categories.ts";
import { webUrl } from "./clippings.tsx";
import { plainTitle } from "./echo-title.ts";
import { answered, type FooterAnswer, subscribeForm } from "./footer.tsx";
import { dayIn, headline, shortTitle } from "./front.tsx";
import { firstSentence } from "./sentence.ts";
import { composeSheet, measure, textColumns } from "./sheet.ts";

/** The 24-hour change as it is shown, rounded; null for a wave that was not up 24 hours ago. */
const percentOf = (row: RankRow) => (row.change24h === null ? null : Math.round(row.change24h));

/** "6 sources, up 119%"; the sources alone for a level or a new wave. */
export function metaLine(row: RankRow, t: Translate): string {
  const sources = row.sourceCount;
  const percent = percentOf(row);
  if (percent === null || percent === 0) return t("mosaic.sources", { sources });
  return percent > 0
    ? t("mosaic.sources.up", { sources, percent })
    : t("mosaic.sources.down", { sources, percent: -percent });
}

/** Waves set as modules at most; the rest are briefs. */
export const SHEET_MODULES = 20;

/** The subscribe module's field. */
export const SHEET_FIELD = "sheet-email";

/** Sentences to a paragraph of a story's text. */
const PARAGRAPH = 2;

/** A summary as a deck and paragraphs: its first sentence, then the rest. */
export function storyText(text: string, lang: Language): { deck: string; paragraphs: string[] } {
  const deck = firstSentence(text, lang);
  const rest = text.trim().slice(deck.length).trim();
  const sentences = [...new Intl.Segmenter(lang, { granularity: "sentence" }).segment(rest)]
    .map((s) => s.segment.trim())
    .filter((s) => s !== "");
  const paragraphs: string[] = [];
  // Languages written without spaces join their sentences without one.
  const joint = lang === "en" ? " " : "";
  for (let i = 0; i < sentences.length; i += PARAGRAPH) {
    paragraphs.push(sentences.slice(i, i + PARAGRAPH).join(joint));
  }
  return { deck, paragraphs };
}

export interface SheetOptions {
  /** The section's accessible name. */
  name: string;
  edition: Edition;
  meta: SiteMeta;
  lang: Language;
  t: Translate;
  href: (row: RankRow) => string;
  /** A section's head; the front page has none. */
  heading?: NonNullable<FrontSheetProps["heading"]>;
  /** Whether the page has the subscribe module (the front page's). */
  subscribe: boolean;
  answer?: FooterAnswer;
  /** Where a story's echoes are read, for what the others wrote; left out, no story has the list. */
  queries?: Pick<ReadQueries, "topic">;
}

/** Stories that get the others' headlines: the first of the page, the ones set widest. */
export const WIRE_STORIES = 8;
/** Headlines under the page's first story, and under any other. */
const WIRE_LEAD = 6;
const WIRE_OTHER = 4;

/** What the others wrote on `row`: each publisher's first echo, the earliest first. */
async function wireOf(
  row: RankRow,
  count: number,
  o: SheetOptions,
): Promise<FrontSheetStory["wire"]> {
  const found = await o.queries?.topic(row.slug);
  if (found?.kind !== "topic") return undefined;
  const echoes = [...found.topic.clippings].sort(
    (a, b) => Date.parse(a.firstSeenAt) - Date.parse(b.firstSeenAt),
  );
  const seen = new Set<string>();
  const items = echoes
    .filter((e) => !seen.has(e.groupId) && seen.add(e.groupId))
    .slice(0, count)
    .map((e) => {
      const href = webUrl(e.url);
      return {
        source: e.groupName,
        title: plainTitle(e.title),
        ...(href === undefined ? {} : { href }),
      };
    });
  if (items.length < 2) return undefined;
  return {
    title: o.t("sheet.wire"),
    items,
    all: o.t("sheet.wire.all", { count: echoes.length }),
  };
}

/** The page of `rows`, the edition's waves or some of them, in the ranking's order; null when there is none. */
export async function sheet(
  rows: readonly RankRow[],
  o: SheetOptions,
): Promise<JSX.Element | null> {
  const { edition, meta, lang, t } = o;
  if (rows.length === 0) return null;
  const summaryOf = (row: RankRow) => row.summaries.find((s) => s.lang === lang);
  const set = rows.filter((row, i) => i === 0 || summaryOf(row) !== undefined);
  const modules = set.slice(0, SHEET_MODULES);
  const others = rows.filter((row) => !modules.includes(row));
  const today = dayIn(edition.startsAt, meta.timeZone);
  const stories: FrontSheetStory[] = modules.map((row) => {
    const summary = summaryOf(row);
    const words = summary === undefined ? undefined : storyText(summary.text, lang);
    const image = row.image;
    return {
      href: o.href(row),
      title: headline(row, lang),
      trend: row.trend,
      peek: {
        api: `${API_PREFIX}/topics/${encodeURIComponent(row.slug)}`,
        label: t("mosaic.peek", { title: shortTitle(row, lang).text }),
      },
      meta: t("mosaic.meta", { sources: row.sourceCount, echoes: row.echoCount }),
      ...(dayIn(row.formedAt, meta.timeZone) === today ? { fresh: t("sheet.new") } : {}),
      ...(summary === undefined || words === undefined
        ? {}
        : {
            deck: { text: words.deck, lang: summary.lang },
            ...(words.paragraphs.length === 0
              ? {}
              : { text: { paragraphs: words.paragraphs, lang: summary.lang } }),
          }),
      ...(image === null
        ? {}
        : {
            image: {
              src: image.url,
              width: image.width,
              height: image.height,
              credit: { text: t("newsImage.credit", { host: image.host }), href: image.echoUrl },
            },
          }),
    };
  });
  const form = o.subscribe ? subscribeForm(lang, meta) : undefined;
  const told = modules.map((row, i) => ({
    height: row.height,
    title: measure(stories[i]?.title.text ?? ""),
    text: measure(summaryOf(row)?.text ?? ""),
    picture: row.image !== null,
  }));
  const plan = {
    ...composeSheet(told, { modules: SHEET_MODULES, subscribe: form !== undefined }),
    stories: told,
  };
  // The page's first stories that head a module get the others' headlines; read together (#514).
  const heads = plan.bands
    .flatMap((band) => band.flatMap((cell) => cell.stories))
    .filter(({ role }) => role !== "sub")
    .slice(0, WIRE_STORIES);
  await Promise.all(
    heads.map(async ({ index }, i) => {
      const row = modules[index];
      const story = stories[index];
      if (row === undefined || story === undefined) return;
      const wire = await wireOf(row, i === 0 ? WIRE_LEAD : WIRE_OTHER, o);
      if (wire !== undefined) stories[index] = { ...story, wire };
    }),
  );
  const bands: FrontSheetProps["bands"] = plan.bands.map((band) =>
    band.map((cell) => ({
      span: cell.span,
      stories: cell.stories.flatMap(({ index, role }) => {
        const story = stories[index];
        const told = plan.stories[index];
        return story === undefined || told === undefined
          ? []
          : [{ story, role, columns: textColumns(told, cell.span, role) }];
      }),
      ...(cell.subscribe === true ? { subscribe: true } : {}),
    })),
  );
  return (
    <FrontSheet
      name={o.name}
      {...(o.heading === undefined ? {} : { heading: o.heading })}
      banner={plan.banner}
      bands={bands}
      points={Math.max(...edition.ranking.map((row) => row.trend.length))}
      peek={{
        until: edition.startsAt,
        more: t("mosaic.peek.more", { count: "{count}" }),
        lang,
        timeZone: meta.timeZone,
      }}
      {...(form === undefined
        ? {}
        : {
            subscribe: answered(
              { ...form, id: SHEET_FIELD, label: t("mosaic.subscribe"), art: t("newsbox.art") },
              o.answer,
            ),
          })}
      {...(others.length === 0 ? {} : { briefs: briefs(others, o) })}
    />
  );
}

/** The waves after the modules, grouped by section in the order of each one's first wave; the ones with none last. */
function briefs(rows: readonly RankRow[], o: SheetOptions): FrontSheetBriefs {
  const { lang, t } = o;
  const groups = new Map<string, RankRow[]>();
  for (const row of rows) {
    const key = row.category ?? "";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const keys = [...groups.keys()].sort((a, b) => Number(a === "") - Number(b === ""));
  return {
    title: t("sheet.briefs"),
    note: t(rows.length === 1 ? "sheet.briefs.note.one" : "sheet.briefs.note", {
      count: rows.length,
    }),
    groups: keys.map((key) => {
      const list = groups.get(key) ?? [];
      return {
        name: key === "" ? t("sheet.other") : categoryName(key, t),
        count: t(list.length === 1 ? "sheet.count.one" : "sheet.count", { count: list.length }),
        rows: list.map((row) => {
          const summary = row.summaries.find((s) => s.lang === lang);
          return {
            href: o.href(row),
            title: shortTitle(row, lang),
            height: row.height,
            ...(summary === undefined
              ? {}
              : { summary: { text: firstSentence(summary.text, lang), lang: summary.lang } }),
          };
        }),
      };
    }),
  };
}
