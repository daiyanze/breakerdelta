/**
 * The story page's chart as numbers (owner's prototype, 2026-12-28): the
 * box it is drawn in and the height's line. Pure, so the server and the
 * island draw the same thing and a test needs no DOM.
 */

// `top` keeps the line's stroke inside the box at the wave's peak.
export const BOX = { width: 320, height: 120, bars: 14, top: 3 };

/** The height's line and the area under it, the tallest at the top of the box. */
export function chartPaths(heights: readonly number[]): { line: string; area: string } {
  const max = Math.max(...heights, 1);
  const step = heights.length > 1 ? BOX.width / (heights.length - 1) : 0;
  const at = (h: number, i: number) =>
    `${Math.round(i * step * 10) / 10},${Math.round((BOX.height - (h / max) * (BOX.height - BOX.top)) * 10) / 10}`;
  const points =
    heights.length === 1
      ? [at(heights[0] ?? 0, 0), `${BOX.width},${at(heights[0] ?? 0, 0).split(",")[1]}`]
      : heights.map(at);
  const line = `M${points.join(" L")}`;
  return { line, area: `${line} L${BOX.width},${BOX.height} L0,${BOX.height} Z` };
}

/** The point under a pointer: `share` is how far along the box it is, 0 to 1. */
export function pointAt(share: number, count: number): number {
  if (count < 2 || !Number.isFinite(share)) return 0;
  return Math.min(Math.max(Math.round(share * (count - 1)), 0), count - 1);
}

/** Where a point stands in the box, left to right. */
export const xOf = (point: number, count: number): number =>
  count < 2 ? 0 : Math.round(((point * BOX.width) / (count - 1)) * 10) / 10;
