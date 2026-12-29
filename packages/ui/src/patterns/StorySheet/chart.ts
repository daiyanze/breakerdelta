export const BOX = { width: 320, height: 120, bars: 14, top: 3 };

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

export function pointAt(share: number, count: number): number {
  if (count < 2 || !Number.isFinite(share)) return 0;
  return Math.min(Math.max(Math.round(share * (count - 1)), 0), count - 1);
}

export const xOf = (point: number, count: number): number =>
  count < 2 ? 0 : Math.round(((point * BOX.width) / (count - 1)) * 10) / 10;
