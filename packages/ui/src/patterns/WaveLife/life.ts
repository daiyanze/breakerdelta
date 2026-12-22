/**
 * The geometry of a wave's height over time. Pure: times and heights in,
 * path data and places out. The plot is `WIDTH` by `HEIGHT` units, stretched
 * to its box (`preserveAspectRatio="none"`, strokes that do not scale), so
 * one drawing serves every width. Its bottom edge is a height of 0; the
 * tallest height reaches `TOP` under its top edge.
 */

export const WIDTH = 1000;
export const HEIGHT = 256;
/** Room over the tallest height, for the dot on it. */
export const TOP = 20;

/** More points than this are thinned (`thin`). */
export const MAX_POINTS = 400;
const BUCKETS = 100;

export interface LifePoint {
  /** Milliseconds since the epoch. */
  at: number;
  height: number;
}

/** The first and the last instant of the chart. */
export interface LifeSpan {
  from: number;
  to: number;
}

export function lifeSpan(times: readonly number[]): LifeSpan {
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const t of times) {
    if (t < from) from = t;
    if (t > to) to = t;
  }
  return { from, to };
}

/** An instant as a share of the plot's width, 0 to 1; a span of one instant is all at its start. */
export function share(at: number, span: LifeSpan): number {
  return span.to === span.from ? 0 : (at - span.from) / (span.to - span.from);
}

/**
 * At most four of every bucket of consecutive points, `BUCKETS` or fewer
 * buckets: the first, the lowest, the highest and the last, so the highest
 * and the lowest point of all are kept. `MAX_POINTS` or fewer are all kept.
 */
export function thin<P extends LifePoint>(points: readonly P[]): readonly P[] {
  if (points.length <= MAX_POINTS) return points;
  const size = Math.ceil(points.length / BUCKETS);
  const out: P[] = [];
  for (let i = 0; i < points.length; i += size) {
    const bucket = points.slice(i, i + size);
    const heights = bucket.map((p) => p.height);
    const keep = new Set([
      0,
      heights.indexOf(Math.min(...heights)),
      heights.indexOf(Math.max(...heights)),
      bucket.length - 1,
    ]);
    out.push(...bucket.filter((_, k) => keep.has(k)));
  }
  return out;
}

export interface Place {
  x: number;
  y: number;
}

/** A coordinate as it is written: one decimal. */
export const coord = (v: number) => Math.round(v * 10) / 10;

/** The points as places in the plot, one each; `points` are at different instants, oldest first. */
export function places(points: readonly LifePoint[], span: LifeSpan): readonly Place[] {
  const top = points.reduce((max, p) => Math.max(max, p.height), 0) || 1;
  return points.map((p) => ({
    x: share(p.at, span) * WIDTH,
    y: HEIGHT - (p.height / top) * (HEIGHT - TOP),
  }));
}

/** Rounds of averaging at least, and one more for every so many heights. */
const ROUNDS = 2;
const PER_ROUND = 9;

/**
 * Heights without their corners (owner, 2026-12-22: smooth, as the charts
 * were before): each averaged with the two beside it, itself counting
 * twice, as often as the line is long. The first and the last stay, and
 * none goes above a height that was reached. For drawing only: a height
 * that is told is always the run's own.
 */
export function smooth(heights: readonly number[]): readonly number[] {
  let out = heights;
  const rounds = Math.max(ROUNDS, Math.round(heights.length / PER_ROUND));
  for (let n = 0; n < rounds; n++) {
    out = out.map((h, i) => {
      const [before, after] = [out[i - 1], out[i + 1]];
      return before === undefined || after === undefined ? h : (before + 2 * h + after) / 4;
    });
  }
  return out;
}

/**
 * The slope of the curve at each place (monotone cubic, the harmonic mean of
 * the two sides): between two places the curve never goes above the higher
 * or below the lower, so the chart shows no height that was not reached.
 * `level`: it starts and ends level, not on the way up or down.
 */
export function slopes(at: readonly Place[], level = false): number[] {
  const steps = at.slice(1).map((p, i) => {
    const from = at[i] as Place;
    return (p.y - from.y) / (p.x - from.x);
  });
  return at.map((_, i) => {
    const left = steps[i - 1];
    const right = steps[i];
    if (left === undefined || right === undefined) return level ? 0 : (left ?? right ?? 0);
    return left * right <= 0 ? 0 : (2 * left * right) / (left + right);
  });
}

/** The line through the places. One place is a point: no line. */
export function linePath(at: readonly Place[], level = false): string {
  const [first, ...rest] = at;
  if (first === undefined || rest.length === 0) return "";
  const m = slopes(at, level);
  let d = `M${coord(first.x)},${coord(first.y)}`;
  rest.forEach((p, i) => {
    const from = at[i] as Place;
    const third = (p.x - from.x) / 3;
    const c1 = `${coord(from.x + third)},${coord(from.y + third * (m[i] as number))}`;
    const c2 = `${coord(p.x - third)},${coord(p.y - third * (m[i + 1] as number))}`;
    d += ` C${c1} ${c2} ${coord(p.x)},${coord(p.y)}`;
  });
  return d;
}

/** The area under the line. */
export function areaPath(at: readonly Place[]): string {
  const line = linePath(at);
  const first = at[0];
  const last = at.at(-1);
  if (line === "" || first === undefined || last === undefined) return "";
  return `${line} L${coord(last.x)},${HEIGHT} L${coord(first.x)},${HEIGHT} Z`;
}

/** The index of the place nearest to `x`, of places from left to right. */
export function nearest(xs: readonly number[], x: number): number {
  let best = 0;
  xs.forEach((at, i) => {
    if (Math.abs(at - x) < Math.abs((xs[best] as number) - x)) best = i;
  });
  return best;
}
