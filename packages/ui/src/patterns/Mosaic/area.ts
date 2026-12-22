/**
 * The geometry of a wave's small area chart on the front page. Pure:
 * heights in, a path and its box out. The box is as wide as the wave's part
 * of the window: a wave younger than the window starts at 0, where it was
 * before it was a wave, and its chart ends sooner, so its length says how
 * long it has been up. The curve is `linePath`'s, which never goes above a
 * height that was reached.
 */
import { linePath, type Place } from "../WaveLife/life.ts";

/** A chart's box in units: the whole window's width, and the height. */
export interface AreaBox {
  width: number;
  height: number;
}

/** The narrowest a young wave's chart gets, as a share of the box. */
const LEAST = 0.36;

export interface Area extends AreaBox {
  d: string;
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
  const drawn = young || heights.length === 1 ? [0, ...heights] : heights;
  const share = young ? Math.max((drawn.length - 1) / Math.max(points - 1, 1), LEAST) : 1;
  const width = Math.round(box.width * Math.min(share, 1));
  const at: Place[] = drawn.map((h, i) => ({
    x: (i / (drawn.length - 1)) * width,
    y: box.height * (1 - Math.min(Math.max(h, 0) / max, 1)),
  }));
  return {
    width,
    height: box.height,
    d: `${linePath(at)} L${width},${box.height} L0,${box.height} Z`,
  };
}
