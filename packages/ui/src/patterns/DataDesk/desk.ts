/**
 * The data page's arithmetic (owner, 2026-12-27: one page for tables, charts
 * and filters). Pure: the page's rows and the reader's filters in, the rows
 * to show, the bars and the pivot table out. No JSX and no clock, so the
 * server and the island give the same answer, and a test needs no DOM.
 */

/** One wave of the period, as the page's table lists it. */
export interface DeskRow {
  slug: string;
  title: string;
  lang: string;
  href: string;
  /** The category's key; null when the wave has none. */
  category: string | null;
  /** The tallest it stood in the period, and the local day (`YYYY-MM-DD`) it did. */
  peak: number;
  day: string;
  sources: number;
  echoes: number;
  /** Whether it formed in the period. */
  formed: boolean;
}

/** What the reader narrowed the rows to; a field left out narrows nothing. */
export interface DeskFilter {
  /** Local days, both included. */
  from?: string;
  to?: string;
  /** Category keys; `null` stands for the waves with none. */
  categories?: readonly (string | null)[];
  /** Words every one of which the title holds, case ignored. */
  query?: string;
  /** Only the waves that formed in the period. */
  formedOnly?: boolean;
}

export const DESK_SORTS = ["peak", "sources", "echoes", "day", "title"] as const;
export type DeskSort = (typeof DESK_SORTS)[number];

export const DESK_DIMENSIONS = ["category", "day", "week"] as const;
export type DeskDimension = (typeof DESK_DIMENSIONS)[number];

export const DESK_MEASURES = ["waves", "echoes", "sources", "peak"] as const;
export type DeskMeasure = (typeof DESK_MEASURES)[number];

/** The rows the filter leaves, in the order given. */
export function filterRows(rows: readonly DeskRow[], filter: DeskFilter): DeskRow[] {
  const words = (filter.query ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w !== "");
  const categories =
    filter.categories === undefined || filter.categories.length === 0
      ? null
      : new Set(filter.categories);
  return rows.filter((row) => {
    if (filter.from !== undefined && row.day < filter.from) return false;
    if (filter.to !== undefined && row.day > filter.to) return false;
    if (categories !== null && !categories.has(row.category)) return false;
    if (filter.formedOnly === true && !row.formed) return false;
    const title = row.title.toLowerCase();
    return words.every((w) => title.includes(w));
  });
}

/**
 * The rows in order: numbers and days from the largest or latest down, titles
 * from A up, unless `ascending` turns it round. Ties keep the taller wave
 * first, then the slug, so the order never depends on the order given.
 */
export function sortRows(
  rows: readonly DeskRow[],
  by: DeskSort,
  ascending: boolean = by === "title",
): DeskRow[] {
  const key = (a: DeskRow, b: DeskRow): number => {
    switch (by) {
      case "title":
        return a.title < b.title ? -1 : a.title > b.title ? 1 : 0;
      case "day":
        return a.day < b.day ? -1 : a.day > b.day ? 1 : 0;
      default:
        return a[by] - b[by];
    }
  };
  const tie = (a: DeskRow, b: DeskRow): number =>
    b.peak - a.peak || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
  return [...rows].sort((a, b) => (ascending ? key(a, b) : key(b, a)) || tie(a, b));
}

/** The Monday (`YYYY-MM-DD`) of a day's week. */
export function weekOf(day: string): string {
  const at = new Date(`${day}T00:00:00Z`);
  const back = (at.getUTCDay() + 6) % 7;
  at.setUTCDate(at.getUTCDate() - back);
  return at.toISOString().slice(0, 10);
}

/** A row's place along a dimension; `null` is "no category". */
function placeOf(row: DeskRow, dimension: DeskDimension): string | null {
  return dimension === "category" ? row.category : dimension === "day" ? row.day : weekOf(row.day);
}

/** A measure over some rows: a count, a sum, or for `peak` the tallest. */
export function measureOf(rows: readonly DeskRow[], measure: DeskMeasure): number {
  switch (measure) {
    case "waves":
      return rows.length;
    case "peak":
      return rows.reduce((top, r) => Math.max(top, r.peak), 0);
    default:
      return rows.reduce((sum, r) => sum + r[measure], 0);
  }
}

/** The keys of a dimension in order: days and weeks by date, categories by `order`, then by name, none last. */
function keysOf(
  rows: readonly DeskRow[],
  dimension: DeskDimension,
  order: readonly string[],
): (string | null)[] {
  const keys = [...new Set(rows.map((r) => placeOf(r, dimension)))];
  if (dimension !== "category") return keys.sort() as string[];
  const rank = (k: string | null) => {
    if (k === null) return order.length + 1;
    const i = order.indexOf(k);
    return i === -1 ? order.length : i;
  };
  return keys.sort(
    (a, b) => rank(a) - rank(b) || (a === null || b === null ? 0 : a < b ? -1 : a > b ? 1 : 0),
  );
}

export interface DeskBar {
  key: string | null;
  value: number;
}

/** One bar per key of the dimension that has a row, in the dimension's order. */
export function bars(
  rows: readonly DeskRow[],
  dimension: DeskDimension,
  measure: DeskMeasure,
  order: readonly string[] = [],
): DeskBar[] {
  return keysOf(rows, dimension, order).map((key) => ({
    key,
    value: measureOf(
      rows.filter((r) => placeOf(r, dimension) === key),
      measure,
    ),
  }));
}

export interface DeskPivot {
  columns: (string | null)[];
  rows: { key: string | null; cells: number[]; total: number }[];
  /** Each column's total, then the total of all. */
  totals: number[];
  total: number;
}

/**
 * The cross table: one row per key of `down`, one column per key of
 * `across`, each cell the measure over the waves at both. A total is the
 * measure over its own rows, so for `peak` it is the tallest, not a sum.
 */
export function pivot(
  rows: readonly DeskRow[],
  down: DeskDimension,
  across: DeskDimension,
  measure: DeskMeasure,
  order: readonly string[] = [],
): DeskPivot {
  const columns = keysOf(rows, across, order);
  return {
    columns,
    rows: keysOf(rows, down, order).map((key) => {
      const own = rows.filter((r) => placeOf(r, down) === key);
      return {
        key,
        cells: columns.map((c) =>
          measureOf(
            own.filter((r) => placeOf(r, across) === c),
            measure,
          ),
        ),
        total: measureOf(own, measure),
      };
    }),
    totals: columns.map((c) =>
      measureOf(
        rows.filter((r) => placeOf(r, across) === c),
        measure,
      ),
    ),
    total: measureOf(rows, measure),
  };
}

/** A day's front: its tallest wave, and that wave's part of the day's summed heights (0 to 1). */
export interface DeskFront {
  day: string;
  row: DeskRow;
  share: number;
}

/**
 * Who held the page each day (owner's prototype, 2026-12-27): for every day
 * a wave peaked on, the tallest of them and how much of that day's summed
 * peaks is its own. Oldest day first; a tie goes to the slug that sorts
 * first.
 */
export function fronts(rows: readonly DeskRow[]): DeskFront[] {
  const byDay = new Map<string, DeskRow[]>();
  for (const row of rows) byDay.set(row.day, [...(byDay.get(row.day) ?? []), row]);
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, list]) => {
      const [top] = sortRows(list, "peak");
      const sum = measureOf(list, "peak") === 0 ? 0 : list.reduce((n, r) => n + r.peak, 0);
      return { day, row: top as DeskRow, share: sum === 0 ? 0 : (top as DeskRow).peak / sum };
    });
}

/** A day on which a category had far more waves than on its other days. */
export interface DeskSurge {
  day: string;
  category: string | null;
  /** The waves that peaked that day, and how many times the category's mean of the other days that is. */
  count: number;
  times: number;
}

/** The fewest waves in a day that count as a surge, and the least it is over the other days' mean. */
export const DESK_SURGE = { count: 2, times: 2, days: 3 } as const;

/**
 * The days a category suddenly had more (owner's prototype, 2026-12-27):
 * a category's waves on a day against its mean over the span's other days,
 * a day with none counting as zero. Listed when the day has at least
 * `DESK_SURGE.count` waves and at least `DESK_SURGE.times` the mean; a span
 * of fewer than `DESK_SURGE.days` days has no surge. The most times first,
 * `limit` at most.
 */
export function surges(rows: readonly DeskRow[], limit = 8): DeskSurge[] {
  const days = [...new Set(rows.map((r) => r.day))];
  if (days.length < DESK_SURGE.days) return [];
  const counts = new Map<string | null, Map<string, number>>();
  for (const row of rows) {
    const of = counts.get(row.category) ?? new Map<string, number>();
    of.set(row.day, (of.get(row.day) ?? 0) + 1);
    counts.set(row.category, of);
  }
  const out: DeskSurge[] = [];
  for (const [category, of] of counts) {
    const total = [...of.values()].reduce((a, b) => a + b, 0);
    for (const [day, count] of of) {
      const mean = (total - count) / (days.length - 1);
      // A category seen on one day only has no other day to stand against.
      if (count < DESK_SURGE.count || mean === 0) continue;
      const times = count / mean;
      if (times >= DESK_SURGE.times) out.push({ day, category, count, times });
    }
  }
  return out
    .sort(
      (a, b) =>
        b.times - a.times ||
        (a.day < b.day ? -1 : a.day > b.day ? 1 : 0) ||
        String(a.category).localeCompare(String(b.category)),
    )
    .slice(0, limit);
}
