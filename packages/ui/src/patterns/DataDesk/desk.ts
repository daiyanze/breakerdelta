export interface DeskRow {
  slug: string;
  title: string;
  lang: string;
  href: string;
  category: string | null;
  peak: number;
  day: string;
  sources: number;
  echoes: number;
  formed: boolean;
}

export interface DeskFilter {
  from?: string;
  to?: string;
  categories?: readonly (string | null)[];
  query?: string;
  formedOnly?: boolean;
}

export const DESK_SORTS = ["peak", "sources", "echoes", "day", "title"] as const;
export type DeskSort = (typeof DESK_SORTS)[number];

export const DESK_DIMENSIONS = ["category", "day", "week"] as const;
export type DeskDimension = (typeof DESK_DIMENSIONS)[number];

export const DESK_MEASURES = ["waves", "echoes", "sources", "peak"] as const;
export type DeskMeasure = (typeof DESK_MEASURES)[number];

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

export function weekOf(day: string): string {
  const at = new Date(`${day}T00:00:00Z`);
  const back = (at.getUTCDay() + 6) % 7;
  at.setUTCDate(at.getUTCDate() - back);
  return at.toISOString().slice(0, 10);
}

function placeOf(row: DeskRow, dimension: DeskDimension): string | null {
  return dimension === "category" ? row.category : dimension === "day" ? row.day : weekOf(row.day);
}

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
  totals: number[];
  total: number;
}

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

export interface DeskFront {
  day: string;
  row: DeskRow;
  share: number;
}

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

export interface DeskSurge {
  day: string;
  category: string | null;
  count: number;
  times: number;
}

export const DESK_SURGE = { count: 2, times: 2, days: 3 } as const;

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
