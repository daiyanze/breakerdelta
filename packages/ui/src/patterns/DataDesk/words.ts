/**
 * The words dicranum's fields and tables say, from a page's strings: an island's
 * props are JSON, so a sentence comes as text with `{names}` to fill, and
 * dicranum asks for functions.
 */

/** The words dicranum's parts say, for the page's language; a `{name}` is filled in here. */
export interface DataDeskWords {
  /** A BCP 47 tag, for month names and numbers. */
  locale: string;
  /** "{from}–{to} of {of}" */
  rows: string;
  /** "Page {page} of {of}" */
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
  /** "Remove {what}" */
  remove: string;
  previousMonth: string;
  nextMonth: string;
  previousYear: string;
  nextYear: string;
  /** The button that opens a chart's numbers as a table. */
  numbers: string;
  nothing: string;
  total: string;
}

/** Puts the values in a text's `{names}`. */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));

/** What `TextFilter`, `MultiSelect` and `DateRange` say. */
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

/** What `DataTable` says. */
export function tableWordsOf(words: DataDeskWords) {
  return {
    ...filterWordsOf(words),
    // No row: the table says so itself, and "1–0 of 0" says nothing more.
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
