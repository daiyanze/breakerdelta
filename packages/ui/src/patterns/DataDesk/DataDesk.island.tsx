/** @jsxImportSource dicranum */
/**
 * The data page's desk (owner, 2026-12-27; ADR 0046): the period's waves
 * as a table the reader can narrow and sort, two charts of the same rows,
 * and a cross table of them. The fields, the table and the charts are
 * dicranum's; the cross table is worked out here (`desk.ts`)
 * and handed to dicranum's table, which has no pivot of its own. Everything
 * follows the three fields above the table. An island, because the fields
 * narrow the rows in the browser; the server writes the whole of it, so
 * the page reads without script. Styles: `DataDesk.css`.
 *
 * It imports `island.ts` directly, not the runtime's index, so the
 * renderer never reaches its browser bundle.
 */
import {
  AreaChart,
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
} from "dicranum";
import { island } from "../../runtime/island.ts";
import {
  bars,
  DESK_MEASURES,
  type DeskDimension,
  type DeskRow,
  filterRows,
  fronts,
  pivot,
  surges,
} from "./desk.ts";
import {
  companyBars,
  DESK_ECHOES,
  type DeskEchoes,
  daySpan,
  decode,
  filterEchoes,
  groupBars,
  lags,
  shifts,
  sparks,
  spreads,
  steps,
  warmth,
} from "./echoes.ts";
import { type DataDeskWords, fill, filterWordsOf, tableWordsOf } from "./words.ts";

export type { DataDeskWords, DeskEchoes };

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
  /** The page's head: its page number, its name as the first heading, and the span of days. */
  heading?: { page: string; title: string; note: string };
  /** "{count} waves, {echoes} echoes match": what the fields leave. */
  count: string;
  /** Who held the page each day, and the days a category had far more: names, and "{times} times". */
  fronts?: { name: string; note: string };
  surges?: { name: string; note: string; times: string; none: string };
  /**
   * The waves' echoes, each with its source group and when it was first
   * seen, and the words of what is counted from them: the field that
   * narrows by group, the groups with the most echoes ("{count} echoes"),
   * who reported early ("{hours} hours"), how long a story stays warm
   * ("{from} to {to} hours"), how a story spread ("{count} groups") and
   * the table's column of echoes by day. Without them none of these shows.
   */
  echoes?: DeskEchoes;
  reach?: {
    field: string;
    most: { name: string; note: string; figure: string };
    early: { name: string; note: string; figure: string; none: string };
    warm: { name: string; note: string; step: string; share: string };
    spread: { name: string; note: string; figure: string; none: string };
    spark: string;
  };
  /**
   * The words of what is counted by company, shown when the echoes name
   * any: the field that narrows by company, the companies named most
   * ("{count} echoes"), and who is named more in the last days than in
   * the days before ("{was} to {now}").
   */
  named?: {
    field: string;
    most: { name: string; note: string; figure: string };
    shift: { name: string; note: string; figure: string; none: string };
  };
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

/** One row of the cross table as dicranum's table reads it: a name, a number per column, a total. */
type CrossRow = { key: string; name: string; total: number } & Record<string, string | number>;

const ACROSS = ["week", "day"] as const satisfies readonly DeskDimension[];

export function DataDesk(props: DataDeskProps) {
  const { words, table, charts, cross } = props;
  const day = signal<Filter>({});
  const category = signal<Filter>({});
  const query = signal<Filter>({});
  const group = signal<Filter>({});
  const company = signal<Filter>({});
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

  const reach = props.echoes === undefined ? undefined : props.reach;
  const every = props.echoes === undefined ? [] : decode(props.echoes);
  const groupName = (id: string) => props.echoes?.groups.find((g) => g.id === id)?.name ?? id;
  const titleOf = (slug: string) => props.rows.find((r) => r.slug === slug);
  const companies = props.echoes?.companies ?? [];
  const named = reach === undefined || companies.length === 0 ? undefined : props.named;
  const companyName = (id: string) => companies.find((c) => c.id === id)?.name ?? id;
  const companyOrder = companies.map((c) => c.id);
  /** The fields that narrow echoes: the chosen groups and companies. */
  const narrowed = () => ({
    ...(group.value.in?.length ? { groups: group.value.in } : {}),
    ...(named !== undefined && company.value.in?.length ? { companies: company.value.in } : {}),
  });
  // A wave is of a group when one of its echoes is, and of a company when the title of one names it.
  const ofGroups = computed(() => {
    const by = narrowed();
    if (by.groups === undefined && by.companies === undefined) return null;
    return new Set(filterEchoes(every, by).map((e) => e.slug));
  });

  const shown = computed(() => {
    const { from, to } = day.value;
    const { in: chosen } = category.value;
    const { text } = query.value;
    const reported = ofGroups.value;
    const rows = reported === null ? props.rows : props.rows.filter((r) => reported.has(r.slug));
    return filterRows(rows, {
      ...(from === undefined ? {} : { from }),
      ...(to === undefined ? {} : { to }),
      ...(chosen === undefined ? {} : { categories: chosen.map((v) => (v === NONE ? null : v)) }),
      ...(text === undefined ? {} : { query: text }),
    });
  });

  const echoes = computed(() => shown.value.reduce((n, r) => n + r.echoes, 0));
  // The shown waves' echoes, of the chosen groups: what the four counts below read.
  const heard = computed(() =>
    filterEchoes(every, {
      slugs: new Set(shown.value.map((r) => r.slug)),
      ...narrowed(),
    }),
  );
  const mentioned = computed(() =>
    companyBars(heard.value, companyOrder).slice(0, DESK_ECHOES.companies),
  );
  const lastDay = (props.echoes?.days ?? []).reduce((a, b) => (a > b ? a : b), "");
  const shifted = computed(() =>
    shifts(heard.value, lastDay, companyOrder).slice(0, DESK_ECHOES.companies),
  );
  /** Two dots on one line: a hollow one for the days before, a full one for the last days. */
  const dumbbell = (was: number, now: number, top: number) => {
    const at = (n: number) => ((n / Math.max(1, top)) * 100).toFixed(1);
    const dot = (cls: string, n: number) => (
      <line class={cls} x1={at(n)} x2={at(n)} y1={4} y2={4} />
    );
    return (
      <svg class="DataDesk-shift" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        <line class="DataDesk-shift-track" x1={0} x2={100} y1={4} y2={4} />
        <line class="DataDesk-shift-span" x1={at(was)} x2={at(now)} y1={4} y2={4} />
        {dot("DataDesk-shift-was", was)}
        {dot("DataDesk-shift-hole", was)}
        {dot("DataDesk-shift-now", now)}
      </svg>
    );
  };
  const most = computed(() => groupBars(heard.value).slice(0, DESK_ECHOES.groups));
  const early = computed(() => lags(heard.value).slice(0, DESK_ECHOES.groups));
  const warm = computed(() => warmth(heard.value));
  const spreading = computed(() => spreads(heard.value));
  const sparkDays = daySpan(props.echoes?.days ?? []);
  const sparked = sparks(every, sparkDays);
  const hours = (n: number) => (n < 10 ? n.toFixed(1) : String(Math.round(n)));
  /** A small still line or columns: numbers in a box 100 wide and 24 tall. */
  const spark = (values: readonly number[], kind: "line" | "columns") => {
    const top = Math.max(1, ...values);
    const w = 100 / Math.max(1, values.length);
    return (
      <svg
        class="DataDesk-spark"
        viewBox="0 0 100 24"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {kind === "columns" ? (
          values.map((v, i) =>
            v === 0 ? null : (
              <rect
                x={(i * w).toFixed(2)}
                y={(24 - (v / top) * 24).toFixed(2)}
                width={Math.max(0.5, w - 0.5).toFixed(2)}
                height={((v / top) * 24).toFixed(2)}
              />
            ),
          )
        ) : (
          <polyline
            class="DataDesk-spark-line"
            points={values
              .flatMap((v, i) => {
                const y = (23 - (v / top) * 22).toFixed(2);
                return [`${(i * w).toFixed(2)},${y}`, `${((i + 1) * w).toFixed(2)},${y}`];
              })
              .join(" ")}
          />
        )}
      </svg>
    );
  };
  const held = computed(() => fronts(shown.value));
  const surged = computed(() => surges(shown.value));
  const percent = (share: number) => Math.round(share * 100);
  const bar = (share: number) => (
    <svg class="DataDesk-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
      <rect width={Math.max(1, Math.round(share * 100))} height={4} />
    </svg>
  );

  const filterWords = filterWordsOf(words);
  const tableWords = tableWordsOf(words);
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
    ...(reach === undefined || sparkDays.length < 2
      ? []
      : [
          {
            key: "spark",
            label: reach.spark,
            value: () => "",
            sort: false,
            cell: (r: DeskRow) => spark(sparked.get(r.slug) ?? [], "columns"),
          } satisfies Column<DeskRow>,
        ]),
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
      {props.heading === undefined ? null : (
        <header class="DataDesk-head">
          <span class="DataDesk-head-note">{props.heading.page}</span>
          <h1 class="DataDesk-head-title">{props.heading.title}</h1>
          <span class="DataDesk-head-note">{props.heading.note}</span>
        </header>
      )}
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
        {reach === undefined || props.echoes === undefined ? null : (
          <MultiSelect
            id={`${props.id}-group`}
            label={reach.field}
            items={props.echoes.groups.map((g) => ({ value: g.id, label: g.name }))}
            value={group}
            words={filterWords}
          />
        )}
        {named === undefined ? null : (
          <MultiSelect
            id={`${props.id}-company`}
            label={named.field}
            items={companies.map((c) => ({ value: c.id, label: c.name }))}
            value={company}
            words={filterWords}
          />
        )}
        <TextFilter
          id={`${props.id}-query`}
          label={props.fields.query}
          placeholder={props.fields.placeholder}
          value={query}
          words={filterWords}
        />
      </div>
      <p class="DataDesk-count" role="status">
        {() => fill(props.count, { count: shown.value.length, echoes: echoes.value })}
      </p>

      <div class="DataDesk-charts">
        <figure class="DataDesk-chart">
          <figcaption class="DataDesk-caption">{charts.byDay}</figcaption>
          {/* The prototype's pale, smooth area; a day or two has no line to draw, so it stays bars. */}
          {() => {
            const days = bars(shown.value, "day", "waves");
            const Chart = days.length < 3 ? BarChart : AreaChart;
            return (
              <Chart
                label={charts.byDay}
                hideLabel
                {...(days.length < 3 ? {} : { smooth: true })}
                data={() => days}
                x={(b) => b.key ?? ""}
                xName={charts.day}
                series={[{ label: props.measures.waves, key: "value" }]}
                words={chartWords}
              />
            );
          }}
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

      {props.fronts === undefined && props.surges === undefined ? null : (
        <div class="DataDesk-charts">
          {props.surges === undefined ? null : (
            <section class="DataDesk-chart" aria-labelledby={`${props.id}-surges`}>
              <h2 class="DataDesk-name" id={`${props.id}-surges`}>
                {props.surges.name}
              </h2>
              {() =>
                surged.value.length === 0 ? (
                  <p class="DataDesk-note">{props.surges?.none}</p>
                ) : (
                  <ol class="DataDesk-list">
                    {surged.value.map((s) => (
                      <li class="DataDesk-row">
                        <span class="DataDesk-row-day">{s.day.slice(5)}</span>
                        <span class="DataDesk-row-name">{nameOf(s.category)}</span>
                        {bar(s.times / (surged.value[0]?.times ?? 1))}
                        <span class="DataDesk-row-figure">
                          {fill(props.surges?.times ?? "", { times: s.times.toFixed(1) })}
                        </span>
                      </li>
                    ))}
                  </ol>
                )
              }
              <p class="DataDesk-note">{props.surges.note}</p>
            </section>
          )}
          {props.fronts === undefined ? null : (
            <section class="DataDesk-chart" aria-labelledby={`${props.id}-fronts`}>
              <h2 class="DataDesk-name" id={`${props.id}-fronts`}>
                {props.fronts.name}
              </h2>
              {() => (
                <ol class="DataDesk-list">
                  {held.value.map((f) => (
                    <li class="DataDesk-row" data-front>
                      <span class="DataDesk-row-day">{f.day.slice(5)}</span>
                      {bar(f.share)}
                      <span class="DataDesk-row-figure">{percent(f.share)}%</span>
                      <a
                        class="DataDesk-link DataDesk-row-title"
                        href={f.row.href}
                        lang={f.row.lang}
                      >
                        {f.row.title}
                      </a>
                    </li>
                  ))}
                </ol>
              )}
              <p class="DataDesk-note">{props.fronts.note}</p>
            </section>
          )}
        </div>
      )}

      {reach === undefined ? null : (
        <div class="DataDesk-charts">
          <section class="DataDesk-chart" aria-labelledby={`${props.id}-most`}>
            <h2 class="DataDesk-name" id={`${props.id}-most`}>
              {reach.most.name}
            </h2>
            {() => (
              <ol class="DataDesk-list">
                {most.value.map((g) => (
                  <li class="DataDesk-row" data-named>
                    <span class="DataDesk-row-name">{groupName(g.group)}</span>
                    {bar(g.echoes / (most.value[0]?.echoes ?? 1))}
                    <span class="DataDesk-row-figure">
                      {fill(reach.most.figure, { count: g.echoes })}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <p class="DataDesk-note">{reach.most.note}</p>
          </section>
          <section class="DataDesk-chart" aria-labelledby={`${props.id}-early`}>
            <h2 class="DataDesk-name" id={`${props.id}-early`}>
              {reach.early.name}
            </h2>
            {() =>
              early.value.length === 0 ? (
                <p class="DataDesk-note">{reach.early.none}</p>
              ) : (
                <ol class="DataDesk-list">
                  {early.value.map((g) => (
                    <li class="DataDesk-row" data-named>
                      <span class="DataDesk-row-name">{groupName(g.group)}</span>
                      {bar(g.hours / Math.max(1, ...early.value.map((e) => e.hours)))}
                      <span class="DataDesk-row-figure">
                        {fill(reach.early.figure, { hours: hours(g.hours) })}
                      </span>
                    </li>
                  ))}
                </ol>
              )
            }
            <p class="DataDesk-note">{reach.early.note}</p>
          </section>
        </div>
      )}

      {named === undefined ? null : (
        <div class="DataDesk-charts">
          <section class="DataDesk-chart" aria-labelledby={`${props.id}-named`}>
            <h2 class="DataDesk-name" id={`${props.id}-named`}>
              {named.most.name}
            </h2>
            {() => (
              <ol class="DataDesk-list">
                {mentioned.value.map((c) => (
                  <li class="DataDesk-row" data-named>
                    <span class="DataDesk-row-name">{companyName(c.company)}</span>
                    {bar(c.echoes / (mentioned.value[0]?.echoes ?? 1))}
                    <span class="DataDesk-row-figure">
                      {fill(named.most.figure, { count: c.echoes })}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <p class="DataDesk-note">{named.most.note}</p>
          </section>
          <section class="DataDesk-chart" aria-labelledby={`${props.id}-shift`}>
            <h2 class="DataDesk-name" id={`${props.id}-shift`}>
              {named.shift.name}
            </h2>
            {() => {
              const top = Math.max(1, ...shifted.value.map((c) => Math.max(c.was, c.now)));
              return shifted.value.length === 0 ? (
                <p class="DataDesk-note">{named.shift.none}</p>
              ) : (
                <ol class="DataDesk-list">
                  {shifted.value.map((c) => (
                    <li class="DataDesk-row" data-named>
                      <span class="DataDesk-row-name">{companyName(c.company)}</span>
                      {dumbbell(c.was, c.now, top)}
                      <span class="DataDesk-row-figure">
                        {fill(named.shift.figure, { was: c.was, now: c.now })}
                        {c.now > c.was ? " ▲" : c.now < c.was ? " ▼" : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              );
            }}
            <p class="DataDesk-note">{named.shift.note}</p>
          </section>
        </div>
      )}

      {reach === undefined ? null : (
        <div class="DataDesk-charts">
          <figure class="DataDesk-chart">
            <figcaption class="DataDesk-name">{reach.warm.name}</figcaption>
            <BarChart
              label={reach.warm.name}
              hideLabel
              data={() =>
                warm.value.map((share, i) => ({
                  step: fill(reach.warm.step, {
                    from: steps()[i] ?? 0,
                    to: (steps()[i] ?? 0) + DESK_ECHOES.step,
                  }),
                  value: Math.round(share * 1000) / 10,
                }))
              }
              x="step"
              xName={reach.warm.name}
              series={[{ label: reach.warm.share, key: "value" }]}
              words={chartWords}
            />
            <p class="DataDesk-note">{reach.warm.note}</p>
          </figure>
          <section class="DataDesk-chart" aria-labelledby={`${props.id}-spread`}>
            <h2 class="DataDesk-name" id={`${props.id}-spread`}>
              {reach.spread.name}
            </h2>
            {() =>
              spreading.value.length === 0 ? (
                <p class="DataDesk-note">{reach.spread.none}</p>
              ) : (
                <ol class="DataDesk-list">
                  {spreading.value.map((s) => {
                    const row = titleOf(s.slug);
                    return (
                      <li class="DataDesk-row" data-spread>
                        {spark(s.joined, "line")}
                        <span class="DataDesk-row-figure">
                          {fill(reach.spread.figure, { count: s.groups })}
                        </span>
                        <a
                          class="DataDesk-link DataDesk-row-title"
                          href={row?.href}
                          lang={row?.lang}
                        >
                          {row?.title ?? s.slug}
                        </a>
                      </li>
                    );
                  })}
                </ol>
              )
            }
            <p class="DataDesk-note">{reach.spread.note}</p>
          </section>
        </div>
      )}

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
