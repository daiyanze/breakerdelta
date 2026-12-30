export interface DataDeskWords {
  locale: string;
  rows: string;
  page: string;
  empty: string;
  none: string;
  first: string;
  previous: string;
  next: string;
  last: string;
  size: string;
  all: string;
  from: string;
  to: string;
  anyDate: string;
  search: string;
  noMatch: string;
  clear: string;
  clearAll: string;
  remove: string;
  previousMonth: string;
  nextMonth: string;
  previousYear: string;
  nextYear: string;
  numbers: string;
  nothing: string;
  total: string;
}

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));

export function filterWordsOf(words: DataDeskWords) {
  return {
    locale: words.locale,
    all: words.all,
    from: words.from,
    to: words.to,
    anyDate: words.anyDate,
    search: words.search,
    noMatch: words.noMatch,
    clear: words.clear,
    clearAll: words.clearAll,
    remove: (what: string) => fill(words.remove, { what }),
    previousMonth: words.previousMonth,
    nextMonth: words.nextMonth,
    previousYear: words.previousYear,
    nextYear: words.nextYear,
    spans: [],
  };
}

export function tableWordsOf(words: DataDeskWords) {
  return {
    ...filterWordsOf(words),
    rows: (from: number, to: number, of: number) =>
      of === 0 ? "" : fill(words.rows, { from, to, of }),
    page: (page: number, of: number) => fill(words.page, { page, of }),
    empty: words.empty,
    none: words.none,
    first: words.first,
    previous: words.previous,
    next: words.next,
    last: words.last,
    size: words.size,
  };
}
