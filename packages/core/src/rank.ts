/**
 * The board's order (owner, 2026-12-21): radar's waves, ranked by how much
 * they rose rather than by their heat alone. The candidates are the same
 * as `rankWaves`' (radar's `wave` state); only the order differs.
 *
 * A wave's rise at a run `s` is its heat at `s` less its heat at the run
 * 24 hours earlier (the latest run at or before `s - riseHours`; 0 when it
 * was not a wave or an ebb then, or when no run is that old). Its score is
 * the largest rise over the runs in the last `riseHours` (the current one
 * included), so a wave that has just formed scores its whole heat. Ties go
 * to the higher heat, then the smaller topic id.
 *
 * The owner chose it after a backtest on 12 days of runs: of the hourly
 * top 10, 54% had outside coverage within 48 hours ranked this way, 50% by
 * heat (peak), 47% by summed heat; ranked by the plain 24-hour change of
 * heat now, 42%.
 */
import { HOUR } from "@breakerdelta/radar/core";

/** One wave's or ebb's heat at one run. */
export interface HeatPoint {
  /** The run's start, ms. */
  at: number;
  topicId: string;
  heat: number;
}

/**
 * Each topic's rise score at `now`: the largest heat gain over `riseHours`
 * among the runs `runs` (every run's start, ms, any order) in the window
 * `(now - riseHours, now]`. `points` holds the wave and ebb heats of the
 * runs back to `now - 2 * riseHours` at least.
 */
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

/** The waves among `events`, by rise score, then heat, then id. */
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
