/**
 * "The life of a wave" on the topic page (#126; owner, 2026-12-22), from
 * the topic's `history`: one point per run, with what was known then, and
 * its annotations. Two moments the topic has in fields of its own are added
 * when the annotations leave them out: the forming (`formedAt`) and, with
 * more than one point, the peak (`peak`). Every height is the data's, shown
 * whole; every time is the site's.
 */
import type { TopicPage } from "@bd/contracts";
import type { LifeEvent, LifeStep, WaveLifeProps } from "@bd/ui/patterns";
import type { Translate } from "../strings/index.ts";
import { type LocalTime, localTime } from "./strip.tsx";

type Topic = Pick<
  TopicPage,
  "history" | "formedAt" | "peak" | "state" | "sourceCount" | "clippings"
>;
type Annotation = Topic["history"]["annotations"][number];

const DAY = 86_400_000;
/** From this span on a date can come twice, so dates carry their year. */
const YEAR = 365 * DAY;
/** At most this many rows are scans; a longer history has a row a day. */
const SCAN_ROWS = 24;

interface LifeOptions {
  /** The site's IANA time zone. */
  timeZone: string;
  t: Translate;
}

/** An instant's day and time, worded; with its year when `year`. */
function wording(timeZone: string, year: boolean, t: Translate) {
  const dayOf = (l: Pick<LocalTime, "year" | "month" | "day">) => {
    const month = t(`month.short.${l.month}`);
    return year
      ? t("life.day.year", { month, day: l.day, year: l.year })
      : t("life.day", { month, day: l.day });
  };
  const clock = (l: LocalTime) =>
    `${String(l.hour).padStart(2, "0")}:${String(l.minute).padStart(2, "0")}`;
  return {
    local: (at: number) => localTime(new Date(at), timeZone),
    dayOf,
    clock,
    timeOf: (l: LocalTime) => t("life.time", { day: dayOf(l), time: clock(l) }),
  };
}
type Wording = ReturnType<typeof wording>;

/** The annotations, with the forming and the peak, oldest first; at one instant the forming leads. */
export function moments(topic: Topic): Annotation[] {
  const { annotations, points } = topic.history;
  const has = (kind: Annotation["kind"]) => annotations.some((a) => a.kind === kind);
  const all = [...annotations];
  if (!has("formed")) all.unshift({ at: topic.formedAt, kind: "formed" });
  if (!has("peak") && points.length > 1) all.push({ at: topic.peak.at, kind: "peak" });
  const first = (a: Annotation) => (a.kind === "formed" ? 0 : 1);
  return all.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || first(a) - first(b));
}

/** The height at `at`: the last point's up to then, else the first one's. */
function heightAt(topic: Topic, at: string): number {
  if (Date.parse(at) === Date.parse(topic.peak.at)) return topic.peak.height;
  const before = topic.history.points.filter((p) => Date.parse(p.at) <= Date.parse(at)).at(-1);
  return (before ?? topic.history.points[0] ?? topic.peak).height;
}

function event(a: Annotation, topic: Topic, words: Wording, t: Translate): LifeEvent {
  const local = words.local(Date.parse(a.at));
  return {
    at: a.at,
    what:
      a.kind === "peak"
        ? t("life.event.peak", { height: Math.round(heightAt(topic, a.at)) })
        : t(`life.event.${a.kind}`),
    time: words.timeOf(local),
  };
}

// --------------------------------------------------------------- the table

/** Every scan while there are few; else every day's highest, lowest and last height. */
function table(topic: Topic, words: Wording, t: Translate): WaveLifeProps["table"] {
  const { points } = topic.history;
  const whole = (n: number) => String(Math.round(n));
  if (points.length <= SCAN_ROWS) {
    return {
      caption: t("life.table"),
      head: [t("life.table.time"), t("life.table.height")],
      rows: points.map((p) => [words.timeOf(words.local(Date.parse(p.at))), whole(p.height)]),
    };
  }
  const days = new Map<string, { day: string; high: number; low: number; last: number }>();
  for (const p of points) {
    const l = words.local(Date.parse(p.at));
    const key = `${l.year}-${l.month}-${l.day}`;
    const d = days.get(key);
    if (d === undefined) {
      days.set(key, { day: words.dayOf(l), high: p.height, low: p.height, last: p.height });
    } else {
      d.high = Math.max(d.high, p.height);
      d.low = Math.min(d.low, p.height);
      d.last = p.height;
    }
  }
  return {
    caption: t("life.table.days"),
    head: [t("life.table.day"), t("life.table.high"), t("life.table.low"), t("life.table.last")],
    rows: [...days.values()].map((d) => [d.day, whole(d.high), whole(d.low), whole(d.last)]),
  };
}

function summary(topic: Topic, words: Wording, t: Translate): string {
  const { points } = topic.history;
  const first = points[0];
  const last = points.at(-1);
  const time = (at: string) => words.timeOf(words.local(Date.parse(at)));
  if (first === undefined || last === undefined || points.length === 1) {
    const only = first ?? topic.peak;
    return t("life.summary.one", { at: time(only.at), height: Math.round(only.height) });
  }
  return t("life.summary", {
    from: time(first.at),
    to: time(last.at),
    first: Math.round(first.height),
    peak: Math.round(topic.peak.height),
    peakAt: time(topic.peak.at),
    last: Math.round(last.height),
  });
}

/**
 * Whether the clippings' sources add up to `sourceCount`: only then does the
 * mark count them, so the page never shows another number than the topic's.
 */
const countable = (topic: Topic) =>
  new Set(topic.clippings.map((c) => c.groupId)).size === topic.sourceCount;

/** The moments the mark names; a new summary changes nothing about the wave. */
const NAMED = {
  formed: "life.event.formed",
  merged: "life.event.merged",
  went_flat: "life.event.went_flat",
} as const;
const named = (kind: Annotation["kind"]) =>
  kind in NAMED ? NAMED[kind as keyof typeof NAMED] : undefined;

/**
 * What the mark says at each point: a moment of the wave at the first scan
 * that saw it, the peak, else how many sources there were by then and which
 * came last. With it, the latest echo collected by then.
 */
function says(
  topic: Topic,
  moments: readonly Annotation[],
  t: Translate,
): { says: string | undefined; found: LifeStep["found"] }[] {
  const { points } = topic.history;
  const counted = countable(topic);
  const arrivals = [...topic.clippings].sort(
    (a, b) => Date.parse(a.firstSeenAt) - Date.parse(b.firstSeenAt),
  );
  const seen = new Set<string>();
  let latest: string | undefined;
  let next = 0;
  const found: LifeStep["found"][] = [];
  const lines = points.map((_, i) => {
    // A run starts at its instant and collects after it: by its end is before the next one's.
    const end = Date.parse(points[i + 1]?.at ?? "9999-12-31T00:00:00Z");
    for (; next < arrivals.length; next++) {
      const echo = arrivals[next];
      if (echo === undefined || Date.parse(echo.firstSeenAt) >= end) break;
      if (!seen.has(echo.groupId)) latest = echo.groupName;
      seen.add(echo.groupId);
    }
    found.push(arrivals[next - 1]?.title);
    if (latest === undefined) return undefined;
    if (!counted) return t("life.latest", { name: latest });
    return seen.size === 1
      ? t("life.sources.one", { name: latest })
      : t("life.sources", { count: seen.size, name: latest });
  });
  const last = points.length - 1;
  for (const m of moments) {
    const key = named(m.kind);
    if (key === undefined) continue;
    const i = points.findIndex((p) => Date.parse(p.at) >= Date.parse(m.at));
    if (i >= 0 && i < last) lines[i] = t(key);
  }
  const peak = points.findIndex((p) => Date.parse(p.at) === Date.parse(topic.peak.at));
  if (peak >= 0 && (peak < last || topic.state === "flat")) lines[peak] = t("topic.peak");
  return lines.map((line, i) => ({ says: line, found: found[i] }));
}

export function waveLife(topic: Topic, { timeZone, t }: LifeOptions): WaveLifeProps {
  const { points } = topic.history;
  const annotations = moments(topic);
  const instants = [...points, ...annotations].map((p) => Date.parse(p.at));
  const words = wording(timeZone, Math.max(...instants) - Math.min(...instants) >= YEAR, t);
  const lines = says(topic, annotations, t);
  const flat = topic.state === "flat";
  const last = points.at(-1);
  const time = (at: string) => words.timeOf(words.local(Date.parse(at)));
  return {
    id: "topic-life",
    name: t("life.name"),
    points: points.map((p, i) => {
      const said = lines[i];
      return {
        at: p.at,
        height: p.height,
        time: p === last && !flat ? t("life.now", { time: time(p.at) }) : time(p.at),
        ...(said?.says === undefined ? {} : { says: said.says }),
        ...(said?.found === undefined ? {} : { found: said.found }),
      };
    }),
    // A wave that is over is told by its peak.
    start: flat ? topic.peak.at : (last?.at ?? topic.formedAt),
    flat,
    events: annotations.map((a) => event(a, topic, words, t)),
    summary: summary(topic, words, t),
    label: t("life.label"),
    hint: t("life.hint"),
    table: table(topic, words, t),
  };
}
