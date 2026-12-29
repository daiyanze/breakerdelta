import { coord, linePath, type Place, smooth } from "./life.ts";

export interface AreaBox {
  width: number;
  height: number;
}

const LEAST = 0.36;

export interface Area extends AreaBox {
  d: string;
  line: string;
  points: readonly Place[];
}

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
