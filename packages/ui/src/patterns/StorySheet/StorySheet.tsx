/** @jsxImportSource dicra */
/**
 * A story's page as a newspaper sets it (owner's prototype, 2026-12-28;
 * `design/newspaper/README.md`): a line with the section and the way back,
 * the headline, its deck and one line under it, centred over a double
 * rule; then the story in the wide column with what each source wrote
 * under it, day by day, and beside a thin line a rail: the wave's height
 * over its life with its echoes under the same span, its facts, who
 * reported first, where the echoes came from, and the section's other
 * stories. The stories beside it in the edition close the page. One column
 * under the two-column breakpoint. Server-rendered; every string is
 * finished text. Styles: `StorySheet.css`.
 */
import type { Child, JSX } from "dicra/jsx-runtime";

type Text = { text: string; lang: string };

export interface StorySheetDay {
  /** "Thursday, Dec 17". */
  day: string;
  rows: readonly {
    time: string;
    source: string;
    /** "First", on the wave's earliest echo. */
    tag?: string;
    /** The source's own headline; none when the echo has no words. */
    title: Text;
    href?: string;
  }[];
}

export interface StorySheetProps {
  /** The id of the headline, which names the article. */
  id: string;
  /** The story's section, "Page 4, Policy", a link to its page; left out for a wave with no category. */
  kicker?: { text: string; href: string };
  /** The way back to the front page, at the end of the kicker's line. */
  back?: { text: string; href: string };
  /** The headline, in its own language. */
  title: Text;
  /** The summary's first sentence, under the headline. */
  deck?: Text;
  /** "6 independent sources, 31 echoes". */
  byline: string;
  /**
   * The wave's height over its life, oldest first, and where in that span
   * (0 to 1) each echo was first seen; the ends of the span in words.
   */
  chart?: {
    name: string;
    heights: readonly number[];
    echoes: readonly number[];
    from: string;
    to: string;
  };
  /** The rail's name, "The wave in figures". */
  factsName: string;
  /** What is known of the wave: "High water" and "196, Nov 19 at 14:00". */
  facts: readonly { label: string; value: string }[];
  /** Who reported first: the earliest sources in order, the first with its time, the others with how much later. */
  first?: { name: string; rows: readonly { source: string; when: string }[] };
  /** Where the echoes came from: a bar a source, `share` of the largest (0 to 1). */
  sources?: { name: string; rows: readonly { source: string; count: string; share: number }[] };
  /** The section's other stories. */
  same?: { name: string; items: readonly { href: string; title: Text; note: string }[] };
  /** Under those, in the rail. */
  rail?: Child;
  /** What each source wrote, by day; `rest` opens under the first days. */
  reports?: {
    name: string;
    days: readonly StorySheetDay[];
    rest?: { all: string; days: readonly StorySheetDay[] };
  };
  /** The stories before and after this one in the edition. */
  pager?: {
    previous?: { label: string; href: string; title: Text };
    next?: { label: string; href: string; title: Text };
  };
  /** The story: the wide column. */
  children: Child;
}

// `top` keeps the line's stroke inside the box at the wave's peak.
const BOX = { width: 320, height: 120, bars: 14, top: 3 };

/** The height's line and the area under it, the tallest at the top of the box. */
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

function days(list: readonly StorySheetDay[]): JSX.Element[] {
  return list.map((day) => (
    <section class="StorySheet-day">
      <h3 class="StorySheet-date">{day.day}</h3>
      <ol class="StorySheet-reports">
        {day.rows.map((row) => (
          <li class="StorySheet-report">
            <span class="StorySheet-time">{row.time}</span>
            <span class="StorySheet-source">
              {row.source}
              {row.tag === undefined ? null : <span class="StorySheet-tag">{row.tag}</span>}
            </span>
            <span class="StorySheet-words" lang={row.title.lang}>
              {row.href === undefined ? (
                row.title.text
              ) : (
                <a class="StorySheet-report-link" href={row.href}>
                  {row.title.text}
                </a>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  ));
}

export function StorySheet(props: StorySheetProps): JSX.Element {
  const { kicker, back, deck, chart, first, sources, same, reports, pager } = props;
  const drawn = chart === undefined || chart.heights.length < 2 ? null : chartPaths(chart.heights);
  return (
    <article class="StorySheet" aria-labelledby={props.id}>
      {kicker === undefined && back === undefined ? null : (
        <p class="StorySheet-kicker">
          {kicker === undefined ? (
            <span />
          ) : (
            <a class="StorySheet-section" href={kicker.href}>
              {kicker.text}
            </a>
          )}
          {back === undefined ? null : (
            <a class="StorySheet-section" href={back.href}>
              {back.text}
            </a>
          )}
        </p>
      )}
      <header class="StorySheet-head">
        <h1 id={props.id} class="StorySheet-title" lang={props.title.lang}>
          {props.title.text}
        </h1>
        {deck === undefined ? null : (
          <p class="StorySheet-deck" lang={deck.lang}>
            {deck.text}
          </p>
        )}
        <p class="StorySheet-byline">{props.byline}</p>
      </header>
      <div class="StorySheet-body">
        <div class="StorySheet-main">
          {props.children}
          {reports === undefined || reports.days.length === 0 ? null : (
            <section class="StorySheet-wire" aria-labelledby={`${props.id}-reports`}>
              <h2 class="StorySheet-name" id={`${props.id}-reports`}>
                {reports.name}
              </h2>
              {days(reports.days)}
              {reports.rest === undefined || reports.rest.days.length === 0 ? null : (
                <details class="StorySheet-rest">
                  <summary class="StorySheet-all">{reports.rest.all}</summary>
                  {days(reports.rest.days)}
                </details>
              )}
            </section>
          )}
        </div>
        <aside class="StorySheet-rail" aria-label={props.factsName}>
          {chart === undefined || drawn === null ? null : (
            <section class="StorySheet-block">
              <h2 class="StorySheet-name">{chart.name}</h2>
              <svg
                class="StorySheet-chart"
                viewBox={`0 0 ${BOX.width} ${BOX.height + BOX.bars}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path class="StorySheet-chart-fill" d={drawn.area} />
                <path class="StorySheet-chart-line" d={drawn.line} />
                {chart.echoes.map((at) => (
                  <rect
                    class="StorySheet-chart-echo"
                    x={Math.round(Math.min(Math.max(at, 0), 1) * (BOX.width - 2) * 10) / 10}
                    y={BOX.height + 4}
                    width={2}
                    height={BOX.bars - 4}
                  />
                ))}
              </svg>
              <p class="StorySheet-span">
                <span>{chart.from}</span>
                <span>{chart.to}</span>
              </p>
            </section>
          )}
          <section class="StorySheet-block">
            <h2 class="StorySheet-name">{props.factsName}</h2>
            <dl class="StorySheet-facts">
              {props.facts.map((fact) => (
                <div class="StorySheet-fact">
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {first === undefined || first.rows.length === 0 ? null : (
            <section class="StorySheet-block">
              <h2 class="StorySheet-name">{first.name}</h2>
              <ol class="StorySheet-list">
                {first.rows.map((row) => (
                  <li class="StorySheet-row">
                    <span>{row.source}</span>
                    <span class="StorySheet-row-note">{row.when}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {sources === undefined || sources.rows.length === 0 ? null : (
            <section class="StorySheet-block">
              <h2 class="StorySheet-name">{sources.name}</h2>
              <ul class="StorySheet-list">
                {sources.rows.map((row) => (
                  <li class="StorySheet-bar-row">
                    <span class="StorySheet-bar-name">{row.source}</span>
                    <svg
                      class="StorySheet-bar"
                      viewBox="0 0 100 4"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <rect width={Math.max(1, Math.round(row.share * 100))} height={4} />
                    </svg>
                    <span class="StorySheet-row-note">{row.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {same === undefined || same.items.length === 0 ? null : (
            <section class="StorySheet-block">
              <h2 class="StorySheet-name">{same.name}</h2>
              <ul class="StorySheet-list">
                {same.items.map((item) => (
                  <li class="StorySheet-same">
                    <a class="StorySheet-same-link" href={item.href} lang={item.title.lang}>
                      {item.title.text}
                    </a>
                    <span class="StorySheet-row-note">{item.note}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {props.rail}
        </aside>
      </div>
      {pager === undefined || (pager.previous === undefined && pager.next === undefined) ? null : (
        <nav class="StorySheet-pager">
          {[pager.previous, pager.next].map((step, i) =>
            step === undefined ? (
              <span />
            ) : (
              <a class="StorySheet-step" href={step.href} {...(i === 1 ? { "data-next": "" } : {})}>
                <span class="StorySheet-step-label">{step.label}</span>
                <span class="StorySheet-step-title" lang={step.title.lang}>
                  {step.title.text}
                </span>
              </a>
            ),
          )}
        </nav>
      )}
    </article>
  );
}
