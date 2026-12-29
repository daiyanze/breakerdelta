export interface SheetStory {
  height: number;
  title: number;
  text: number;
  picture: boolean;
}

export type SheetRole = "lead" | "main" | "sub";

export interface SheetCell {
  span: 2 | 3 | 4;
  stories: { index: number; role: SheetRole }[];
  subscribe?: true;
}

export interface Sheet {
  banner: boolean;
  bands: SheetCell[][];
  briefs: number[];
}

export interface SheetOptions {
  modules: number;
  subscribe: boolean;
}

export function measure(text: string): number {
  let units = 0;
  for (const ch of text) units += (ch.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : 0.5;
  return units;
}

export const BANNER_RATIO = 2.5;

const COLUMNS = 6;
const COLUMN = 190;
const GUTTER = 28;
const GAP = 22;
const SUBSCRIBE = 300;
const PATTERNS: readonly (readonly (2 | 3 | 4)[])[] = [
  [2, 2, 2],
  [4, 2],
  [2, 4],
  [3, 3],
];

const widthOf = (span: number) => span * COLUMN + (span - 1) * GUTTER;

export function estimate(story: SheetStory, span: number, role: SheetRole): number {
  const width = widthOf(span);
  const size = role === "lead" ? 40 : role === "sub" ? 19 : span >= 4 ? 30 : span === 3 ? 27 : 22;
  const head = Math.ceil((story.title * size) / width) * size * 1.2;
  const inner = textColumns(story, span, role);
  const measureOf = (width - (inner - 1) * GUTTER) / inner;
  const lines = Math.ceil((story.text * 16) / measureOf / inner);
  const text = lines * 16 * 1.6;
  const picture =
    !story.picture || role === "sub" ? 0 : ((measureOf * 9) / 16) * (inner === 2 ? 0.5 : 1);
  return head + 34 + text + picture;
}

export const TWO_COLUMNS_FROM = 140;

export function textColumns(story: SheetStory, span: number, role: SheetRole): 1 | 2 {
  return role !== "sub" && span >= 3 && story.text >= TWO_COLUMNS_FROM ? 2 : 1;
}

const key = (pattern: readonly number[]) => pattern.join();

function rules(pattern: readonly number[]): number[] {
  const at: number[] = [];
  let x = 0;
  for (const span of pattern.slice(0, -1)) {
    x += span;
    at.push(x);
  }
  return at;
}

export function composeSheet(stories: readonly SheetStory[], options: SheetOptions): Sheet {
  const count = Math.min(stories.length, Math.max(options.modules, 0));
  const briefs = stories.map((_, i) => i).slice(count);
  const first = stories[0];
  if (first === undefined || count === 0) return { banner: false, bands: [], briefs };
  const second = stories[1];
  const banner = second !== undefined && first.height / Math.max(second.height, 1) >= BANNER_RATIO;
  const at = (i: number) => stories[i] as SheetStory;
  const heightOf = (cell: SheetCell) =>
    cell.subscribe === true
      ? SUBSCRIBE
      : cell.stories.reduce((sum, s) => sum + estimate(at(s.index), cell.span, s.role) + GAP, -GAP);

  let next = 1;
  const fill = (band: SheetCell[]): SheetCell[] => {
    const tallest = Math.max(...band.map(heightOf));
    for (const cell of band) {
      if (cell.subscribe === true) continue;
      while (next < count) {
        const more = estimate(at(next), cell.span, "sub") + GAP;
        if (heightOf(cell) + more > tallest) break;
        cell.stories.push({ index: next, role: "sub" });
        next += 1;
      }
    }
    return band;
  };

  const bands: SheetCell[][] = [];
  const lead: SheetCell[] = [{ span: 4, stories: [{ index: 0, role: "lead" }] }];
  if (count > 1) {
    lead.push({ span: 2, stories: [{ index: 1, role: "main" }] });
    next = 2;
  }
  bands.push(fill(lead));

  let subscribed = !options.subscribe;
  let previous: readonly number[] = [4, 2];
  let before: readonly number[] = [];
  while (next < count || !subscribed) {
    const left = count - next;
    let best: {
      score: number;
      pattern: readonly (2 | 3 | 4)[];
      cells: SheetCell[];
      took: number;
    } | null = null;
    for (const pattern of PATTERNS) {
      const slot = subscribed ? -1 : pattern.lastIndexOf(2);
      if (!subscribed && slot < 0) continue;
      const free = pattern.map((_, c) => c).filter((c) => c !== slot);
      const took = Math.min(free.length, left);
      const wide = [...free].sort((a, b) => (pattern[b] as number) - (pattern[a] as number));
      const long = Array.from({ length: took }, (_, j) => next + j).sort(
        (a, b) => at(b).text - at(a).text,
      );
      const placed = new Map(wide.slice(0, took).map((c, j) => [c, long[j] as number]));
      const cells: SheetCell[] = [];
      pattern.forEach((span, c) => {
        if (c === slot) cells.push({ span: 2, stories: [], subscribe: true });
        else {
          const index = placed.get(c);
          if (index !== undefined) cells.push({ span, stories: [{ index, role: "main" }] });
        }
      });
      if (cells.length === 0) continue;
      const heights = cells.map(heightOf);
      const tallest = Math.max(...heights);
      const waste = cells.reduce(
        (sum, cell, c) => sum + (tallest - (heights[c] as number)) * cell.span,
        0,
      );
      let score =
        (0.5 * waste) / (tallest * COLUMNS) +
        (took < free.length ? 0.3 : 0) +
        (pattern.length === 3 ? -0.12 : pattern[0] === 3 ? 0.05 : 0);
      if (key(pattern) === key(previous)) score += 0.5;
      else if (key(pattern) === key(before)) score += 0.2;
      if (rules(pattern).some((r) => rules(previous).includes(r))) score += 0.05;
      if (best === null || score < best.score) best = { score, pattern, cells, took };
    }
    if (best === null) break;
    next += best.took;
    subscribed = true;
    bands.push(fill(best.cells));
    before = previous;
    previous = best.pattern;
  }
  return { banner, bands, briefs };
}
