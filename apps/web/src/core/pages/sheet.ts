/**
 * How a newspaper page is set (owner, 2026-12-27): one algorithm that takes
 * an edition's stories, tallest first, and sets them in bands of modules on
 * a six-column sheet, so every edition gets a page of its own and no two
 * bands in a row look alike. Pure: numbers in, a plan out; it draws nothing
 * and imports nothing, and `FrontSheet` in `@bd/ui` draws the plan.
 *
 * Nothing here decides what is news: the order is the ranking's, and a
 * story's width follows from how much there is to read (the owner, on the
 * prototype: no long narrow strips; a story is at least two columns wide,
 * and its measure grows with its text). The server cannot measure type, so
 * a module's height is estimated from the length of its words at the sizes
 * `FrontSheet` sets them in. The estimate only has to rank the patterns;
 * the browser's grid aligns what it draws.
 *
 * The plan is for the six-column sheet of a wide window. Narrower windows
 * read the same bands with fewer columns (`FrontSheet.css`).
 */

/** What the algorithm needs to know of one story. */
export interface SheetStory {
  /** Its wave height: only the first two are compared, for the banner. */
  height: number;
  /** The length of its headline and of its text (`measure`). */
  title: number;
  text: number;
  /** Whether it has a picture. */
  picture: boolean;
}

/** `lead`: the page's first story. `main`: a module's own story. `sub`: a shorter one set under it. */
export type SheetRole = "lead" | "main" | "sub";

export interface SheetCell {
  /** Columns of the six. */
  span: 2 | 3 | 4;
  /** The stories set in it, top to bottom, by their index in the input. */
  stories: { index: number; role: SheetRole }[];
  /** The subscribe module: a cell of its own, with no story. */
  subscribe?: true;
}

export interface Sheet {
  /** The first story's headline runs across the whole sheet, over the first band. */
  banner: boolean;
  bands: SheetCell[][];
  /** The stories after the modules, by index: the briefs. */
  briefs: number[];
}

export interface SheetOptions {
  /** Stories set as modules at most; the rest are briefs. */
  modules: number;
  /** Whether the page has a subscribe module. */
  subscribe: boolean;
}

/** A text's length in full-width characters: a CJK character is one, any other a half. */
export function measure(text: string): number {
  let units = 0;
  for (const ch of text) units += (ch.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : 0.5;
  return units;
}

/** The first story is a banner when it is this many times the second. */
export const BANNER_RATIO = 2.5;

const COLUMNS = 6;
/** The sheet the estimate is made on: a column and the gutter between two, in pixels. */
const COLUMN = 190;
const GUTTER = 28;
const GAP = 22;
/** The subscribe module's height (`FRONT_SHEET.subscribe`). */
const SUBSCRIBE = 300;
const PATTERNS: readonly (readonly (2 | 3 | 4)[])[] = [
  [2, 2, 2],
  [4, 2],
  [2, 4],
  [3, 3],
];

const widthOf = (span: number) => span * COLUMN + (span - 1) * GUTTER;

/** A module's estimated height, in pixels, at the sizes `FrontSheet` sets each role in. */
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
  // The line of sources and the chart under the headline.
  return head + 34 + text + picture;
}

/** A text shorter than this stays in one column, however wide its module: two columns of two lines each read worse. */
export const TWO_COLUMNS_FROM = 140;

/** From three columns on, a text long enough is set in two columns of its own. */
export function textColumns(story: SheetStory, span: number, role: SheetRole): 1 | 2 {
  return role !== "sub" && span >= 3 && story.text >= TWO_COLUMNS_FROM ? 2 : 1;
}

const key = (pattern: readonly number[]) => pattern.join();

/** Where a band's column rules fall. */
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
  /** A short cell takes the stories that follow, set small, while they fit under its own. */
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
      // The subscribe module is two columns wide, at the band's end.
      const slot = subscribed ? -1 : pattern.lastIndexOf(2);
      if (!subscribed && slot < 0) continue;
      const free = pattern.map((_, c) => c).filter((c) => c !== slot);
      const took = Math.min(free.length, left);
      // The longest text gets the widest cell.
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
