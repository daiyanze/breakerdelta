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
  at: number;
  echoes: readonly PeekEcho[];
}

export const PEEK_ECHOES = 4;

export function topicOf(answer: unknown): PeekTopic | null {
  if (typeof answer !== "object" || answer === null) return null;
  const { kind, topic } = answer as { kind?: unknown; topic?: Partial<PeekTopic> };
  if (kind !== "topic" || topic?.history === undefined || topic.clippings === undefined)
    return null;
  return topic as PeekTopic;
}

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
