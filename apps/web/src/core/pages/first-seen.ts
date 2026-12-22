/**
 * "Who had it first" on the topic page (owner, 2026-12-22): each source's
 * first report of the story, in the order they came, the moment it became a
 * wave between them, and every other report behind the button. Every report
 * is in its source's own words with its own address; the model writes
 * nothing here.
 */
import type { TopicPage } from "@bd/contracts";
import type { FirstSeenProps, FirstSeenRow } from "@bd/ui/patterns";
import type { Translate } from "../strings/index.ts";
import { webUrl } from "./clippings.tsx";
import { plainTitle } from "./echo-title.ts";
import { type LocalTime, localTime } from "./strip.tsx";

type Echo = TopicPage["clippings"][number];

/** Sources in the rows; the others' reports open with the rest. A bound on the page's length. */
export const FIRST_SEEN_ROWS = 8;

/** A lead time in the page's words: minutes under an hour, hours under two days, else days. */
export function spanText(minutes: number, t: Translate): string {
  if (minutes < 60) return t("span.minutes", { count: Math.max(1, minutes) });
  const hours = Math.round(minutes / 60);
  if (hours < 48) return t("span.hours", { count: hours });
  return t("span.days", { count: Math.round(hours / 24) });
}

/** Times down a list: the day only where it is not the one of the time before it. */
function clock(timeZone: string, t: Translate): (at: string) => string {
  let before = "";
  return (at) => {
    const l: LocalTime = localTime(new Date(at), timeZone);
    const time = `${String(l.hour).padStart(2, "0")}:${String(l.minute).padStart(2, "0")}`;
    const day = `${l.year}-${l.month}-${l.day}`;
    if (day === before) return time;
    before = day;
    return t("topic.time", { month: t(`month.short.${l.month}`), day: l.day, time });
  };
}

/** The section; null for a topic with no report to show. */
export function firstSeen(
  topic: Pick<TopicPage, "clippings" | "formedAt" | "leadTime">,
  timeZone: string,
  t: Translate,
): FirstSeenProps | null {
  const when = (e: { firstSeenAt: string }) => Date.parse(e.firstSeenAt);
  const echoes = [...topic.clippings].sort((a, b) => when(a) - when(b));
  if (echoes.length === 0) return null;
  const counts = new Map<string, number>();
  const firsts: Echo[] = [];
  for (const e of echoes) {
    const count = counts.get(e.groupId) ?? 0;
    if (count === 0) firsts.push(e);
    counts.set(e.groupId, count + 1);
  }
  const shown = firsts.slice(0, FIRST_SEEN_ROWS);
  const on = new Set(shown);
  const rest = echoes.filter((e) => !on.has(e));

  const row = (e: Echo, time: string): FirstSeenRow => {
    const href = webUrl(e.url);
    return {
      id: e.id,
      at: e.firstSeenAt,
      time,
      source: e.groupName,
      title: plainTitle(e.title),
      ...(href === undefined ? {} : { href }),
    };
  };
  const formed = Date.parse(topic.formedAt);
  const after = shown.findIndex((e) => when(e) > formed);
  const before = after < 0 ? shown.length : after;
  // One list of times, the wave's among them, so each names its day only when it changes.
  const time = clock(timeZone, t);
  const early = shown.slice(0, before).map((e) => time(e.firstSeenAt));
  const wave = time(topic.formedAt);
  const times = [...early, ...shown.slice(before).map((e) => time(e.firstSeenAt))];
  const restTime = clock(timeZone, t);
  const { toMedia } = topic.leadTime;
  return {
    id: "first-seen",
    title: t("first.title"),
    rows: shown.map((e, i) => {
      const count = counts.get(e.groupId) ?? 0;
      return {
        ...row(e, times[i] ?? ""),
        count: t(count === 1 ? "first.count.one" : "first.count", { count }),
      };
    }),
    wave: {
      before,
      at: topic.formedAt,
      lead: t("first.wave", { time: wave }),
      ...(toMedia === null || toMedia === 0
        ? {}
        : { text: t("first.early", { span: spanText(toMedia, t) }) }),
    },
    ...(rest.length === 0
      ? {}
      : {
          rest: {
            rows: rest.map((e) => row(e, restTime(e.firstSeenAt))),
            all: t("first.all", { count: echoes.length }),
            fewer: t("first.fewer"),
          },
        }),
  };
}
