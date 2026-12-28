/** @jsxImportSource preact */
/**
 * The data page's desk (owner, 2026-12-27; ADR 0046): the period's waves
 * as a table the reader can narrow and sort, two charts of the same rows,
 * and a cross table of them. The fields, the table and the charts are
 * dicra's (`dicra/preact`); the cross table is worked out here (`desk.ts`)
 * and handed to dicra's table, which has no pivot of its own. Everything
 * follows the three fields above the table. An island, because the fields
 * narrow the rows in the browser; the server writes the whole of it, so
 * the page reads without script. Styles: `DataDesk.css`.
 *
 * It imports `island.ts` directly, not the runtime's index, so the
 * renderer never reaches its browser bundle.
 */
import {
  BarChart,
  DataTable,
  DateRange,
  type Filter,
  MultiSelect,
  type TableColumn,
  TextFilter,
} from "dicra/preact";
import { useMemo, useState } from "preact/hooks";
import { island } from "../../runtime/island.ts";
import {
  bars,
  DESK_MEASURES,
  type DeskDimension,
  type DeskMeasure,
  type DeskRow,
  filterRows,
  pivot,
} from "./desk.ts";

/** The words dicra's parts say, for the page's language; a `{name}` is filled in here. */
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

export interface DataDeskProps {
  /** Unique on the page: the parts' ids start with it. */
  id: string;
  /** Every wave of the period, tallest first. */
  rows: readonly DeskRow[];
  /** The categories in the site's order, each with its name. */
  categories: readonly { key: string; label: string }[];
  /** What a wave with no category is listed under: "Other". */
  uncategorized: string;
  /** The fields above the table. */
  fields: { name: string; day: string; category: string; query: string; placeholder: string };
  /** "{count} waves": how many the fields leave. */
  count: string;
  table: {
    name: string;
    title: string;
    category: string;
    peak: string;
    day: string;
    sources: string;
    echoes: string;
  };
  charts: { byDay: string; byCategory: string; day: string; category: string };
  cross: {
    name: string;
    /** The fields that choose its columns and what it counts. */
    across: string;
    measure: string;
    week: string;
    day: string;
    total: string;
  };
  /** A measure's name, by its key. */
  measures: { waves: string; echoes: string; sources: string; peak: string };
  words: DataDeskWords;
}

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));

/** One row of the cross table as dicra's table reads it: a name, a number per column, a total. */
type CrossRow = { key: string; name: string; total: number } & Record<string, string | number>;

const ACROSS = ["week", "day"] as const satisfies readonly DeskDimension[];

export function DataDesk(props: DataDeskProps) {
  const { words, table, charts, cross } = props;
  const [day, setDay] = useState<Filter>({});
  const [category, setCategory] = useState<Filter>({});
  const [query, setQuery] = useState<Filter>({});
  const [across, setAcross] = useState<(typeof ACROSS)[number]>("week");
  const [measure, setMeasure] = useState<DeskMeasure>("waves");

  const order = props.categories.map((c) => c.key);
  const nameOf = (key: string | null) =>
    key === null
      ? props.uncategorized
      : (props.categories.find((c) => c.key === key)?.label ?? key);
  // "" stands for the waves with no category: a field's value is text.
  const NONE = "";

  const shown = useMemo(
    () =>
      filterRows(props.rows, {
        ...(day.from === undefined ? {} : { from: day.from }),
        ...(day.to === undefined ? {} : { to: day.to }),
        ...(category.in === undefined
          ? {}
          : { categories: category.in.map((v) => (v === NONE ? null : v)) }),
        ...(query.text === undefined ? {} : { query: query.text }),
      }),
    [props.rows, day, category, query],
  );

  const filterWords = {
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
  const tableWords = {
    ...filterWords,
    rows: (from: number, to: number, of: number) => fill(words.rows, { from, to, of }),
    page: (page: number, of: number) => fill(words.page, { page, of }),
    empty: words.empty,
    none: words.none,
    first: words.first,
    previous: words.previous,
    next: words.next,
    last: words.last,
    size: words.size,
  };
  const chartWords = {
    locale: words.locale,
    numbers: words.numbers,
    nothing: words.nothing,
    none: words.nothing,
    total: words.total,
  };

  const columns: TableColumn<DeskRow>[] = [
    { key: "title", label: table.title },
    { key: "category", label: table.category, cell: (r) => nameOf(r.category) },
    { key: "peak", label: table.peak, align: "end" },
    { key: "day", label: table.day, nowrap: true },
    { key: "sources", label: table.sources, align: "end" },
    { key: "echoes", label: table.echoes, align: "end" },
  ];

  const byDay = bars(shown, "day", "waves");
  const byCategory = bars(shown, "category", "waves", order).map((b) => ({
    name: nameOf(b.key),
    value: b.value,
  }));

  const crossed = pivot(shown, "category", across, measure, order);
  const crossColumns: TableColumn<CrossRow>[] = [
    { key: "name", label: table.category },
    ...crossed.columns.map((c, i) => ({
      key: `c${i}`,
      label: (c ?? "").slice(5),
      align: "end" as const,
    })),
    { key: "total", label: cross.total, align: "end" },
  ];
  const crossRows: CrossRow[] = [
    ...crossed.rows.map((r) => ({
      key: r.key ?? NONE,
      name: nameOf(r.key),
      total: r.total,
      ...Object.fromEntries(r.cells.map((cell, i) => [`c${i}`, cell])),
    })),
    ...(crossed.rows.length === 0
      ? []
      : [
          {
            key: "\u0000total",
            name: cross.total,
            total: crossed.total,
            ...Object.fromEntries(crossed.totals.map((cell, i) => [`c${i}`, cell])),
          },
        ]),
  ];

  return (
    <div class="DataDesk">
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a flex row in every browser. */}
      <div class="DataDesk-fields" role="group" aria-label={props.fields.name}>
        <DateRange
          id={`${props.id}-day`}
          label={props.fields.day}
          value={day}
          onChange={setDay}
          words={filterWords}
        />
        <MultiSelect
          id={`${props.id}-category`}
          label={props.fields.category}
          items={[
            ...props.categories.map((c) => ({ value: c.key, label: c.label })),
            { value: NONE, label: props.uncategorized },
          ]}
          value={category}
          onChange={setCategory}
          words={filterWords}
        />
        <TextFilter
          id={`${props.id}-query`}
          label={props.fields.query}
          placeholder={props.fields.placeholder}
          value={query}
          onChange={setQuery}
          words={filterWords}
        />
        <p class="DataDesk-count" role="status">
          {fill(props.count, { count: shown.length })}
        </p>
      </div>

      <div class="DataDesk-charts">
        <figure class="DataDesk-chart">
          <figcaption class="DataDesk-caption">{charts.byDay}</figcaption>
          <BarChart
            label={charts.byDay}
            hideLabel
            data={byDay}
            x={(b) => b.key ?? ""}
            xName={charts.day}
            series={[{ label: props.measures.waves, key: "value" }]}
            words={chartWords}
          />
        </figure>
        <figure class="DataDesk-chart">
          <figcaption class="DataDesk-caption">{charts.byCategory}</figcaption>
          <BarChart
            label={charts.byCategory}
            hideLabel
            across
            data={byCategory}
            x="name"
            xName={charts.category}
            series={[{ label: props.measures.waves, key: "value" }]}
            words={chartWords}
          />
        </figure>
      </div>

      <section class="DataDesk-part" aria-labelledby={`${props.id}-table`}>
        <h2 class="DataDesk-name" id={`${props.id}-table`}>
          {table.name}
        </h2>
        <DataTable
          label={table.name}
          rows={shown}
          columns={columns}
          rowKey="slug"
          sort={{ key: "peak", dir: "desc" }}
          size={25}
          filters="none"
          narrow="cards"
          cells={{
            title: (r) => (
              <a class="DataDesk-link" href={r.href} lang={r.lang}>
                {r.title}
              </a>
            ),
          }}
          words={tableWords}
        />
      </section>

      <section class="DataDesk-part" aria-labelledby={`${props.id}-cross`}>
        <h2 class="DataDesk-name" id={`${props.id}-cross`}>
          {cross.name}
        </h2>
        {/* biome-ignore lint/a11y/useSemanticElements: as above. */}
        <div class="DataDesk-fields" role="group" aria-label={cross.name}>
          <MultiSelect
            id={`${props.id}-across`}
            label={cross.across}
            one
            items={ACROSS.map((a) => ({ value: a, label: cross[a] }))}
            value={{ in: [across] }}
            onChange={(f) => setAcross(ACROSS.find((a) => a === f.in?.[0]) ?? "week")}
            words={filterWords}
          />
          <MultiSelect
            id={`${props.id}-measure`}
            label={cross.measure}
            one
            items={DESK_MEASURES.map((m) => ({ value: m, label: props.measures[m] }))}
            value={{ in: [measure] }}
            onChange={(f) => setMeasure(DESK_MEASURES.find((m) => m === f.in?.[0]) ?? "waves")}
            words={filterWords}
          />
        </div>
        <DataTable
          label={cross.name}
          rows={crossRows}
          columns={crossColumns}
          rowKey="key"
          size={50}
          filters="none"
          words={tableWords}
        />
      </section>
    </div>
  );
}

export default island("DataDesk", DataDesk);
