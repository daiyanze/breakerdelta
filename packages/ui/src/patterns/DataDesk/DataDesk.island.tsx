/** @jsxImportSource dicra */
/**
 * The data page's desk (owner, 2026-12-27; ADR 0046): the period's waves
 * as a table the reader can narrow and sort, two charts of the same rows,
 * and a cross table of them. The fields, the table and the charts are
 * dicra's; the cross table is worked out here (`desk.ts`)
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
  type Column,
  computed,
  createTable,
  DataTable,
  DateRange,
  effect,
  type Filter,
  localSource,
  MultiSelect,
  signal,
  TextFilter,
} from "dicra";
import { island } from "../../runtime/island.ts";
import {
  bars,
  DESK_MEASURES,
  type DeskDimension,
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
  const day = signal<Filter>({});
  const category = signal<Filter>({});
  const query = signal<Filter>({});
  const across = signal<Filter>({ in: ["week"] });
  const measure = signal<Filter>({ in: ["waves"] });
  // The cross table always counts something by something: a cleared field goes back to its first choice.
  effect(() => {
    if (!across.value.in?.length) across.value = { in: ["week"] };
    if (!measure.value.in?.length) measure.value = { in: ["waves"] };
  });

  const order = props.categories.map((c) => c.key);
  const nameOf = (key: string | null) =>
    key === null
      ? props.uncategorized
      : (props.categories.find((c) => c.key === key)?.label ?? key);
  // "" stands for the waves with no category: a field's value is text.
  const NONE = "";

  const shown = computed(() => {
    const { from, to } = day.value;
    const { in: chosen } = category.value;
    const { text } = query.value;
    return filterRows(props.rows, {
      ...(from === undefined ? {} : { from }),
      ...(to === undefined ? {} : { to }),
      ...(chosen === undefined ? {} : { categories: chosen.map((v) => (v === NONE ? null : v)) }),
      ...(text === undefined ? {} : { query: text }),
    });
  });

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

  const columns: Column<DeskRow>[] = [
    {
      key: "title",
      label: table.title,
      cell: (r) => (
        <a class="DataDesk-link" href={r.href} lang={r.lang}>
          {r.title}
        </a>
      ),
    },
    { key: "category", label: table.category, cell: (r) => nameOf(r.category) },
    { key: "peak", label: table.peak, align: "end" },
    { key: "day", label: table.day, nowrap: true },
    { key: "sources", label: table.sources, align: "end" },
    { key: "echoes", label: table.echoes, align: "end" },
  ];

  const waves = createTable<DeskRow>({
    columns,
    key: (r) => r.slug,
    source: localSource(() => shown.value, columns),
    sort: { key: "peak", dir: "desc" },
    size: 25,
    words: tableWords,
  });

  const crossed = computed(() =>
    pivot(
      shown.value,
      "category",
      ACROSS.find((a) => a === across.value.in?.[0]) ?? "week",
      DESK_MEASURES.find((m) => m === measure.value.in?.[0]) ?? "waves",
      order,
    ),
  );
  const crossRows = computed<CrossRow[]>(() => {
    const { rows, total, totals } = crossed.value;
    const cells = (values: readonly number[]) =>
      Object.fromEntries(values.map((value, i) => [`c${i}`, value]));
    const lines: CrossRow[] = rows.map((r) => ({
      key: r.key ?? NONE,
      name: nameOf(r.key),
      total: r.total,
      ...cells(r.cells),
    }));
    if (lines.length > 0)
      lines.push({ key: "\u0000total", name: cross.total, total, ...cells(totals) });
    return lines;
  });
  // A table's columns are fixed: other days or weeks across are another table.
  const crossHeads = computed(() => crossed.value.columns.map((c) => c ?? "").join());
  const CrossTable = (p: { heads: readonly string[] }) => {
    const crossColumns: Column<CrossRow>[] = [
      { key: "name", label: table.category },
      ...p.heads.map((c, i) => ({ key: `c${i}`, label: c.slice(5), align: "end" as const })),
      { key: "total", label: cross.total, align: "end" },
    ];
    return (
      <DataTable
        label={cross.name}
        table={createTable<CrossRow>({
          columns: crossColumns,
          key: (r) => r.key,
          source: localSource(() => crossRows.value, crossColumns),
          size: 50,
          words: tableWords,
        })}
        filters="none"
      />
    );
  };

  return (
    <div class="DataDesk">
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a flex row in every browser. */}
      <div class="DataDesk-fields" role="group" aria-label={props.fields.name}>
        <DateRange
          id={`${props.id}-day`}
          label={props.fields.day}
          value={day}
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
          words={filterWords}
        />
        <TextFilter
          id={`${props.id}-query`}
          label={props.fields.query}
          placeholder={props.fields.placeholder}
          value={query}
          words={filterWords}
        />
        <p class="DataDesk-count" role="status">
          {() => fill(props.count, { count: shown.value.length })}
        </p>
      </div>

      <div class="DataDesk-charts">
        <figure class="DataDesk-chart">
          <figcaption class="DataDesk-caption">{charts.byDay}</figcaption>
          <BarChart
            label={charts.byDay}
            hideLabel
            data={() => bars(shown.value, "day", "waves")}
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
            data={() =>
              bars(shown.value, "category", "waves", order).map((b) => ({
                name: nameOf(b.key),
                value: b.value,
              }))
            }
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
        <DataTable label={table.name} table={waves} filters="none" narrow="cards" />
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
            value={across}
            words={filterWords}
          />
          <MultiSelect
            id={`${props.id}-measure`}
            label={cross.measure}
            one
            items={DESK_MEASURES.map((m) => ({ value: m, label: props.measures[m] }))}
            value={measure}
            words={filterWords}
          />
        </div>
        {() => <CrossTable heads={crossHeads.value === "" ? [] : crossHeads.value.split(",")} />}
      </section>
    </div>
  );
}

export default island("DataDesk", DataDesk);
