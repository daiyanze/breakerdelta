/**
 * The geometry of a wave's small area chart on the front page. Pure:
 * heights in, a path and its box out. The box is as wide as the wave's part
 * of the window: a wave younger than the window starts at 0, where it was
 * before it was a wave, and its chart ends sooner, so its length says how
 * long it has been up. The curve is `linePath`'s through heights smoothed
 * over the hours beside each (owner, 2026-12-22: smooth, as the charts were
 * before), so it never goes above a height that was reached; the first and
 * the last are their own.
 */
import { coord, linePath, type Place, smooth } from "../WaveLife/life.ts";

/** A chart's box in units: the whole window's width, and the height. */
export interface AreaBox {
  width: number;
  height: number;
}

/** The narrowest a young wave's chart gets, as a share of the box. */
const LEAST = 0.36;

export interface Area extends AreaBox {
  /** The water. */
  d: string;
  /** Its surface alone. */
  line: string;
  /** Where each height is; a young wave's first is the 0 before it. */
  points: readonly Place[];
}

/**
 * `heights` oldest first, on a scale whose top is `max`, in a window of
 * `points` heights. Null when there is no height to draw.
 */
export function area(
  heights: readonly number[],
  { max, points, box }: { max: number; points: number; box: AreaBox },
): Area | null {
  if (heights.length === 0 || !(max > 0)) return null;
  const young = heights.length < points;
  const drawn = smooth(young || heights.length === 1 ? [0, ...heights] : heights);
  const share = young ? Math.max((drawn.length - 1) / Math.max(points - 1, 1), LEAST) : 1;
  const width = Math.round(box.width * Math.min(share, 1));
  const at: Place[] = drawn.map((h, i) => ({
    x: coord((i / (drawn.length - 1)) * width),
    y: coord(box.height * (1 - Math.min(Math.max(h, 0) / max, 1))),
  }));
  const line = linePath(at, true);
  return {
    width,
    height: box.height,
    line,
    points: at,
    d: `${line} L${width},${box.height} L0,${box.height} Z`,
  };
}
