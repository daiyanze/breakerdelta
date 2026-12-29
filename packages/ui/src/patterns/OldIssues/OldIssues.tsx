/** @jsxImportSource dicranum */
/**
 * The archive before 1.0 as newspaper pages (owner's prototype,
 * 2026-12-29; `design/newspaper/README.md`). Two layouts from one set of
 * props: the list of days (`months`), a month's name beside its days, each
 * day a large numeral, its first title and the next ones on a line; and one
 * day's old edition (`head`, `entries`), the page's head, one sentence, the
 * entries numbered with one sentence each and whether it was the topic's
 * first appearance. Nothing measured is shown. Not an island. Styles:
 * `OldIssues.css`.
 */
import type { JSX } from "dicranum/jsx-runtime";

/** A text with its own language. */
export interface OldText {
  text: string;
  lang: string;
}

export interface OldDay {
  href: string;
  /** The day of the month: "28". */
  day: string;
  /** "Saturday". */
  weekday: string;
  /** The day in full, the link's name: "Saturday, Nov 28". */
  label: string;
  /** Its first title; then the others, on one line. */
  title?: OldText;
  more: readonly OldText[];
  /** "5 topics". */
  count: string;
}

export interface OldEntry {
  href: string;
  title: OldText;
  /** One sentence of its old text, where it has one. */
  summary?: OldText;
  tag: { text: string; first: boolean };
}

export interface OldIssuesProps {
  /** The way back, on a line of its own (the list of days). */
  back?: { href: string; label: string };
  /** The list of days: each month, newest first. */
  months?: readonly { name: string; days: readonly OldDay[] }[];
  /** One day's page: the way back, the day as the page's first heading, a note. */
  head?: { back: { href: string; label: string }; title: string; note: string };
  /** One sentence under the head. */
  lede?: string;
  /** The day's old editions, each with its entries; `name` is shown when there are several. */
  editions?: readonly { name: string; entries: readonly OldEntry[] }[];
  /** The days just before and after; left out with neither. */
  pager?: {
    label: string;
    earlier?: { href: string; kicker: string; label: string };
    later?: { href: string; kicker: string; label: string };
  };
}

export function OldIssues(props: OldIssuesProps): JSX.Element {
  const editions = props.editions ?? [];
  let n = 0;
  return (
    <div class="OldIssues">
      {props.head === undefined ? null : (
        <header class="OldIssues-head">
          <a class="OldIssues-back" href={props.head.back.href}>
            {props.head.back.label}
          </a>
          <h1 class="OldIssues-title">{props.head.title}</h1>
          <span class="OldIssues-note">{props.head.note}</span>
        </header>
      )}
      {props.lede === undefined ? null : <p class="OldIssues-lede">{props.lede}</p>}
      {props.back === undefined ? null : (
        <p class="OldIssues-return">
          <a class="OldIssues-back" href={props.back.href}>
            {props.back.label}
          </a>
        </p>
      )}
      {(props.months ?? []).map((month) => (
        <section class="OldIssues-month">
          <h2 class="OldIssues-month-name">{month.name}</h2>
          <ol class="OldIssues-days">
            {month.days.map((day) => (
              <li class="OldIssues-day">
                <a class="OldIssues-date" href={day.href} aria-label={day.label}>
                  <span class="OldIssues-number">{day.day}</span>
                  <span class="OldIssues-weekday">{day.weekday}</span>
                </a>
                <div class="OldIssues-text">
                  {day.title === undefined ? null : (
                    <a class="OldIssues-lead" href={day.href} lang={day.title.lang}>
                      {day.title.text}
                    </a>
                  )}
                  {day.more.length === 0 ? null : (
                    <ul class="OldIssues-more">
                      {day.more.map((text) => (
                        <li class="OldIssues-more-item" lang={text.lang}>
                          {text.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <span class="OldIssues-count">{day.count}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {editions.map((edition) => (
        <section class="OldIssues-edition">
          {editions.length > 1 ? <h2 class="OldIssues-edition-name">{edition.name}</h2> : null}
          <ol class="OldIssues-entries">
            {edition.entries.map((entry) => {
              n += 1;
              return (
                <li class="OldIssues-entry">
                  <span class="OldIssues-rank" aria-hidden="true">
                    {n}
                  </span>
                  <div class="OldIssues-text">
                    <a class="OldIssues-lead" href={entry.href} lang={entry.title.lang}>
                      {entry.title.text}
                    </a>
                    {entry.summary === undefined ? null : (
                      <p class="OldIssues-summary" lang={entry.summary.lang}>
                        {entry.summary.text}
                      </p>
                    )}
                    <p class="OldIssues-meta">
                      <span
                        class="OldIssues-tag"
                        {...(entry.tag.first ? { "data-first": "" } : {})}
                      >
                        {entry.tag.text}
                      </span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {props.pager === undefined ? null : (
        <nav class="OldIssues-pager" aria-label={props.pager.label}>
          {props.pager.earlier === undefined ? null : (
            <a class="OldIssues-step" href={props.pager.earlier.href}>
              <span class="OldIssues-step-kicker">{props.pager.earlier.kicker}</span>
              {props.pager.earlier.label}
            </a>
          )}
          {props.pager.later === undefined ? null : (
            <a class="OldIssues-step" data-later href={props.pager.later.href}>
              <span class="OldIssues-step-kicker">{props.pager.later.kicker}</span>
              {props.pager.later.label}
            </a>
          )}
        </nav>
      )}
    </div>
  );
}
