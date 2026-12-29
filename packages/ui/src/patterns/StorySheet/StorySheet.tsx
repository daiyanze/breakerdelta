/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";
import StoryChart from "./StoryChart.island.tsx";

type Text = { text: string; lang: string };

export interface StorySheetDay {
  day: string;
  rows: readonly {
    time: string;
    source: string;
    tag?: string;
    title: Text;
    href?: string;
  }[];
}

export interface StorySheetProps {
  id: string;
  kicker?: { text: string; href: string };
  back?: { text: string; href: string };
  title: Text;
  deck?: Text;
  byline: string;
  note?: string;
  chart?: {
    name: string;
    heights: readonly number[];
    echoes: readonly number[];
    from: string;
    to: string;
    times?: readonly string[];
    told?: string;
  };
  factsName: string;
  facts: readonly { label: string; value: string; href?: string }[];
  first?: { name: string; rows: readonly { source: string; when: string }[] };
  sources?: { name: string; rows: readonly { source: string; count: string; share: number }[] };
  same?: { name: string; items: readonly { href: string; title: Text; note: string }[] };
  rail?: Child;
  reports?: {
    name: string;
    days: readonly StorySheetDay[];
    rest?: { all: string; days: readonly StorySheetDay[] };
  };
  pager?: {
    previous?: { label: string; href: string; title: Text };
    next?: { label: string; href: string; title: Text };
  };
  children: Child;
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
        {props.byline === "" ? null : <p class="StorySheet-byline">{props.byline}</p>}
        {props.note === undefined ? null : <p class="StorySheet-note">{props.note}</p>}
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
          {chart === undefined || chart.heights.length < 2 ? null : (
            <section class="StorySheet-block">
              <h2 class="StorySheet-name">{chart.name}</h2>
              <StoryChart
                heights={chart.heights}
                echoes={chart.echoes}
                {...(chart.times === undefined ? {} : { times: chart.times })}
                {...(chart.told === undefined ? {} : { told: chart.told, label: chart.name })}
              />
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
                  <dt>
                    {fact.href === undefined ? (
                      fact.label
                    ) : (
                      <a class="StorySheet-fact-link" href={fact.href}>
                        {fact.label}
                      </a>
                    )}
                  </dt>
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
