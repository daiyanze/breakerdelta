/**
 * What a story's page tells besides its text (`StorySheet`; owner's
 * prototype, 2026-12-28): each source's reports by day, who reported
 * first, where the echoes came from, the wave's height over its life, the
 * section's other stories and the stories beside it in the edition. Every
 * figure is the read model's; nothing here is computed but counts of the
 * echoes the page lists and how they are set.
 */
import type { Edition, Language, RankRow, SiteMeta, TopicPage } from "@bd/contracts";
import type { StorySheetDay, StorySheetProps } from "@bd/ui/patterns";
import { STRINGS, type Translate } from "../strings/index.ts";
import { webUrl } from "./clippings.tsx";
import { stampDate } from "./dates.ts";
import { plainTitle } from "./echo-title.ts";
import { spanText } from "./first-seen.ts";
import { dayIn, shortTitle } from "./front.tsx";
import { localTime } from "./strip.tsx";
import { at } from "./summary.tsx";

type Echo = TopicPage["clippings"][number];
/** What a row of the reports reads of an echo. */
type Seen = Pick<Echo, "id" | "firstSeenAt" | "groupName" | "title" | "url">;
type Topic = Pick<TopicPage, "clippings" | "history" | "slug" | "summary">;

/** Reports before "all of them" opens; a bound on the page's length. */
export const STORY_REPORTS = 14;
/** Sources under "who reported first", bars under "where from", and stories of the section. */
export const STORY_FIRST = 6;
export const STORY_SOURCES = 6;
export const STORY_SAME = 5;

const when = (e: { firstSeenAt: string }) => Date.parse(e.firstSeenAt);
// Two echoes of one scan are told apart by their ids, so the order is the same however they come.
const inOrder = (topic: Topic) =>
  [...topic.clippings].sort((a, b) => when(a) - when(b) || a.id.localeCompare(b.id));
const pad = (n: number) => String(n).padStart(2, "0");

/** Echoes in time order as days of rows; `first` is the wave's earliest echo, which carries the tag. */
function byDay(
  echoes: readonly Seen[],
  first: Seen | undefined,
  timeZone: string,
  t: Translate,
): StorySheetDay[] {
  const days = new Map<string, StorySheetDay["rows"][number][]>();
  const names = new Map<string, string>();
  for (const e of echoes) {
    const key = dayIn(e.firstSeenAt, timeZone);
    const l = localTime(new Date(e.firstSeenAt), timeZone);
    if (!names.has(key)) {
      const weekday = new Date(Date.UTC(l.year, l.month - 1, l.day)).getUTCDay() as
        | 0
        | 1
        | 2
        | 3
        | 4
        | 5
        | 6;
      names.set(
        key,
        t("bar.date", {
          weekday: t(`weekday.${weekday}`),
          month: t(`month.short.${l.month}`),
          day: l.day,
        }),
      );
    }
    const href = webUrl(e.url);
    days.set(key, [
      ...(days.get(key) ?? []),
      {
        time: `${pad(l.hour)}:${pad(l.minute)}`,
        source: e.groupName,
        ...(e === first ? { tag: t("story.earliest") } : {}),
        title: plainTitle(e.title),
        ...(href === undefined ? {} : { href }),
      },
    ]);
  }
  return [...days].map(([key, rows]) => ({ day: names.get(key) ?? key, rows }));
}

/**
 * An imported topic's pages (ADR 0029): what its old text linked to and
 * still answered, by day. None is marked the earliest: nothing was measured.
 */
export function linkedPages(
  clippings: readonly Seen[],
  name: string,
  timeZone: string,
  t: Translate,
): StorySheetProps["reports"] {
  const echoes = [...clippings].sort((a, b) => when(a) - when(b) || a.id.localeCompare(b.id));
  if (echoes.length === 0) return undefined;
  return { name, days: byDay(echoes, undefined, timeZone, t) };
}

/** Every report by day: the first `STORY_REPORTS`, and the rest under "all of them". */
export function storyReports(
  topic: Topic,
  timeZone: string,
  t: Translate,
): StorySheetProps["reports"] {
  const echoes = inOrder(topic);
  if (echoes.length === 0) return undefined;
  const rest = echoes.slice(STORY_REPORTS);
  return {
    name: t("sheet.wire"),
    days: byDay(echoes.slice(0, STORY_REPORTS), echoes[0], timeZone, t),
    ...(rest.length === 0
      ? {}
      : {
          rest: {
            all: t("first.all", { count: echoes.length }),
            days: byDay(rest, undefined, timeZone, t),
          },
        }),
  };
}

/** The earliest sources in order: the first with its time, the others with how much later. */
export function storyFirst(topic: Topic, timeZone: string, t: Translate): StorySheetProps["first"] {
  const seen = new Set<string>();
  const firsts = inOrder(topic)
    .filter((e) => !seen.has(e.groupId) && seen.add(e.groupId))
    .slice(0, STORY_FIRST);
  const [first] = firsts;
  if (first === undefined || firsts.length < 2) return undefined;
  return {
    name: t("story.first"),
    rows: firsts.map((e, i) => {
      const minutes = Math.round((when(e) - when(first)) / 60_000);
      return {
        source: e.groupName,
        when:
          i === 0
            ? at(e.firstSeenAt, timeZone, t)
            : minutes === 0
              ? t("story.same.time")
              : t("story.later", { span: spanText(minutes, t) }),
      };
    }),
  };
}

/** Echoes a source, the most first; past `STORY_SOURCES` the others are one row. */
export function storySources(topic: Topic, t: Translate): StorySheetProps["sources"] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const e of topic.clippings) {
    const row = counts.get(e.groupId) ?? { name: e.groupName, count: 0 };
    counts.set(e.groupId, { ...row, count: row.count + 1 });
  }
  const sorted = [...counts.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
  if (sorted.length < 2) return undefined;
  const shown = sorted.slice(0, STORY_SOURCES);
  const others = sorted.slice(STORY_SOURCES).reduce((sum, row) => sum + row.count, 0);
  const rows = others === 0 ? shown : [...shown, { name: t("story.other"), count: others }];
  const most = Math.max(...rows.map((row) => row.count));
  return {
    name: t("story.sources"),
    rows: rows.map((row) => ({
      source: row.name,
      count: String(row.count),
      share: row.count / most,
    })),
  };
}

/** The wave's heights over its life, and where in that span each echo was first seen. */
export function storyChart(
  topic: Topic,
  meta: Pick<SiteMeta, "timeZone">,
  lang: Language,
  t: Translate,
): StorySheetProps["chart"] {
  const points = topic.history.points;
  const first = points[0];
  const last = points.at(-1);
  if (first === undefined || last === undefined || points.length < 2) return undefined;
  const from = Date.parse(first.at);
  const span = Date.parse(last.at) - from;
  if (span <= 0) return undefined;
  return {
    name: t("story.chart"),
    heights: points.map((p) => p.height),
    echoes: topic.clippings
      .map((e) => (when(e) - from) / span)
      .filter((x) => x >= 0 && x <= 1)
      .sort((a, b) => a - b),
    from: stampDate(first.at, lang, meta.timeZone),
    to: stampDate(last.at, lang, meta.timeZone),
    times: points.map((p) => at(p.at, meta.timeZone, t)),
    told: STRINGS[lang]["story.told"],
  };
}

type Href = (row: RankRow) => string;

/**
 * Another wave's name beside this story. With no summary published here
 * the page shows no model-written word (`named` in `summary.tsx`), so the
 * other is named by its first source's own headline.
 */
const nameOf = (topic: Topic, row: RankRow, lang: Language) =>
  topic.summary.status === "published" ? shortTitle(row, lang) : row.sourceHeadline;

/** The section's other stories in the latest edition, the tallest first. */
export function storySame(
  topic: Topic,
  edition: Edition | null,
  lang: Language,
  t: Translate,
  href: Href,
): StorySheetProps["same"] {
  const ranking = edition?.ranking ?? [];
  const category = ranking.find((row) => row.slug === topic.slug)?.category ?? null;
  if (category === null) return undefined;
  const items = ranking
    .filter((row) => row.category === category && row.slug !== topic.slug)
    .slice(0, STORY_SAME);
  if (items.length === 0) return undefined;
  return {
    name: t("story.same"),
    items: items.map((row) => ({
      href: href(row),
      title: nameOf(topic, row, lang),
      note: t(row.echoCount === 1 ? "first.count.one" : "first.count", { count: row.echoCount }),
    })),
  };
}

/** The stories before and after this one in the latest edition's ranking. */
export function storyPager(
  topic: Topic,
  edition: Edition | null,
  lang: Language,
  t: Translate,
  href: Href,
): StorySheetProps["pager"] {
  const ranking = edition?.ranking ?? [];
  const i = ranking.findIndex((row) => row.slug === topic.slug);
  if (i === -1) return undefined;
  const step = (row: RankRow | undefined, label: string) =>
    row === undefined ? undefined : { label, href: href(row), title: nameOf(topic, row, lang) };
  const previous = step(ranking[i - 1], t("story.previous"));
  const next = step(ranking[i + 1], t("story.next"));
  return {
    ...(previous === undefined ? {} : { previous }),
    ...(next === undefined ? {} : { next }),
  };
}
