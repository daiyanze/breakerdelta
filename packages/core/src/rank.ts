import { HOUR } from "@breakerdelta/radar/core";

export interface HeatPoint {
  at: number;
  topicId: string;
  heat: number;
}

export function riseScores(
  points: readonly HeatPoint[],
  runs: readonly number[],
  now: number,
  riseHours: number,
): Map<string, number> {
  const span = riseHours * HOUR;
  const byRun = new Map<number, Map<string, number>>();
  for (const p of points) {
    const at = byRun.get(p.at) ?? new Map<string, number>();
    at.set(p.topicId, p.heat);
    byRun.set(p.at, at);
  }
  const sorted = [...new Set(runs)].sort((a, b) => a - b);
  const before = (t: number): number | null => {
    let found: number | null = null;
    for (const r of sorted) {
      if (r > t) break;
      found = r;
    }
    return found;
  };
  const scores = new Map<string, number>();
  for (const s of sorted) {
    if (s <= now - span || s > now) continue;
    const prevRun = before(s - span);
    const prev = prevRun === null ? undefined : byRun.get(prevRun);
    for (const [topicId, heat] of byRun.get(s) ?? []) {
      const rise = heat - (prev?.get(topicId) ?? 0);
      const was = scores.get(topicId);
      if (was === undefined || rise > was) scores.set(topicId, rise);
    }
  }
  return scores;
}

export function rankByRise<E extends { event: string; state: string; heat: number }>(
  events: readonly E[],
  scores: ReadonlyMap<string, number>,
): E[] {
  const score = (e: E) => scores.get(e.event) ?? e.heat;
  return events
    .filter((e) => e.state === "wave")
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        b.heat - a.heat ||
        (a.event < b.event ? -1 : a.event > b.event ? 1 : 0),
    );
}
