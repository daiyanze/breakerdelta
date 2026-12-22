/**
 * What a wave's small chart tells at one hour of its last day: when that
 * was, and the echoes collected by then. Pure: the topic's own record from
 * the public API in, and the chart's points and echoes out.
 */

/** The part of `/api/v1/topics/<slug>` it reads. */
export interface PeekTopic {
  history: { points: readonly { at: string; height: number }[] };
  clippings: readonly {
    id: string;
    groupName: string;
    url: string;
    title: { text: string; lang: string };
    firstSeenAt: string;
  }[];
}

export interface PeekEcho {
  id: string;
  href: string;
  title: string;
  lang: string;
  source: string;
}

export interface PeekHour {
  /** The run's instant, in milliseconds. */
  at: number;
  /** Every echo collected by the end of that run, the latest first. */
  echoes: readonly PeekEcho[];
}

/** Echoes named at once; the rest are counted. */
export const PEEK_ECHOES = 4;

/** The API's answer as a topic; null for any other: a merged, an imported or a missing one. */
export function topicOf(answer: unknown): PeekTopic | null {
  if (typeof answer !== "object" || answer === null) return null;
  const { kind, topic } = answer as { kind?: unknown; topic?: Partial<PeekTopic> };
  if (kind !== "topic" || topic?.history === undefined || topic.clippings === undefined)
    return null;
  return topic as PeekTopic;
}

/**
 * The last `count` runs up to `until`, one a point of the chart, oldest
 * first. An echo belongs to the run it was collected in, which starts at
 * the run's instant: so by the end of a run is before the next one's.
 */
export function peekHours(topic: PeekTopic, count: number, until: number): PeekHour[] {
  const runs = topic.history.points.map((p) => Date.parse(p.at));
  const echoes = topic.clippings
    .filter((c) => /^https?:\/\//.test(c.url))
    .map((c) => ({ seen: Date.parse(c.firstSeenAt), echo: c }))
    .sort((a, b) => b.seen - a.seen);
  const end = runs.filter((at) => at <= until).length;
  return runs.slice(Math.max(0, end - count), end).map((at) => {
    const next = runs[runs.indexOf(at) + 1] ?? Number.POSITIVE_INFINITY;
    return {
      at,
      echoes: echoes
        .filter((e) => e.seen < next)
        .map(({ echo }) => ({
          id: echo.id,
          href: echo.url,
          title: echo.title.text,
          lang: echo.title.lang,
          source: echo.groupName,
        })),
    };
  });
}
