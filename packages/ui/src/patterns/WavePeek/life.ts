export const WIDTH = 1000;
export const HEIGHT = 256;
export const TOP = 20;

export const MAX_POINTS = 400;
const BUCKETS = 100;

export interface LifePoint {
  at: number;
  height: number;
}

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

export function share(at: number, span: LifeSpan): number {
  return span.to === span.from ? 0 : (at - span.from) / (span.to - span.from);
}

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

export const coord = (v: number) => Math.round(v * 10) / 10;

export function places(points: readonly LifePoint[], span: LifeSpan): readonly Place[] {
  const top = points.reduce((max, p) => Math.max(max, p.height), 0) || 1;
  return points.map((p) => ({
    x: share(p.at, span) * WIDTH,
    y: HEIGHT - (p.height / top) * (HEIGHT - TOP),
  }));
}

const ROUNDS = 2;
const PER_ROUND = 9;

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

export function areaPath(at: readonly Place[]): string {
  const line = linePath(at);
  const first = at[0];
  const last = at.at(-1);
  if (line === "" || first === undefined || last === undefined) return "";
  return `${line} L${coord(last.x)},${HEIGHT} L${coord(first.x)},${HEIGHT} Z`;
}

export function nearest(xs: readonly number[], x: number): number {
  let best = 0;
  xs.forEach((at, i) => {
    if (Math.abs(at - x) < Math.abs((xs[best] as number) - x)) best = i;
  });
  return best;
}
