/** @jsxImportSource preact */
/**
 * The back issues as a calendar (owner, 2026-12-28;
 * `design/newspaper/README.md`): a month's own report as a strip, then the
 * month's weeks, a day a cell that opens that day's report and names its
 * tallest wave, and an eighth column for the week's report. Thin lines
 * between cells. Under the two-column breakpoint a week is a list of its
 * days that have a report. Server-rendered; every string is finished text.
 * Styles: `IssueCalendar.css`.
 */
import type { VNode } from "preact";

/** A text with its own language. */
interface Text {
  text: string;
  lang: string;
}

/** A report to open: its address, and its tallest wave when it is still on the site. */
export interface IssueLink {
  href: string;
  /** What a reader of the link alone hears: "Daily report, Thu, Nov 19". */
  label: string;
  title?: Text;
  /** The report of the period the latest run is in. */
  current?: boolean;
}

export interface IssueMonth {
  /** The month's key ("2026-12"), for the heading's id. */
  id: string;
  /** "December 2026". */
  name: string;
  /** The month's report, with "Monthly report" as its name. */
  monthly?: IssueLink & { name: string };
  weeks: readonly {
    /** Monday to Sunday; null for a day of another month. */
    days: readonly ({ day: number; report?: IssueLink } | null)[];
    weekly?: IssueLink;
  }[];
}

export interface IssueCalendarProps {
  /** Monday to Sunday, short: "Mon". */
  weekdays: readonly string[];
  /** The eighth column's name: "Weekly". */
  weeklyName: string;
  /** Newest first. */
  months: readonly IssueMonth[];
}

const link = (issue: IssueLink, body: VNode | string) => (
  <a
    class="IssueCalendar-link"
    href={issue.href}
    aria-label={issue.label}
    {...(issue.current === true ? { "aria-current": "true" as const } : {})}
  >
    {body}
  </a>
);

const title = (issue: IssueLink) =>
  issue.title === undefined ? null : (
    <span class="IssueCalendar-title" lang={issue.title.lang}>
      {issue.title.text}
    </span>
  );

export function IssueCalendar(props: IssueCalendarProps): VNode | null {
  if (props.months.length === 0) return null;
  return (
    <div class="IssueCalendar">
      {props.months.map((month) => {
        const { monthly } = month;
        return (
          <section
            class="IssueCalendar-month"
            key={month.id}
            aria-labelledby={`issues-${month.id}`}
          >
            <header class="IssueCalendar-head">
              <h2 class="IssueCalendar-name" id={`issues-${month.id}`}>
                {month.name}
              </h2>
              {monthly === undefined ? null : (
                <p class="IssueCalendar-monthly">
                  {link(
                    monthly,
                    <>
                      <span class="IssueCalendar-kind">{monthly.name}</span>
                      {title(monthly)}
                    </>,
                  )}
                </p>
              )}
            </header>
            <div class="IssueCalendar-grid">
              <div class="IssueCalendar-days" aria-hidden="true">
                {props.weekdays.map((name) => (
                  <span key={name}>{name}</span>
                ))}
                <span>{props.weeklyName}</span>
              </div>
              {month.weeks.map((week, w) => (
                <ol class="IssueCalendar-week" key={w}>
                  {week.days.map((cell, d) => {
                    const empty = cell === null || cell.report === undefined;
                    const report = cell?.report;
                    return (
                      <li
                        class="IssueCalendar-cell"
                        key={d}
                        {...(empty ? { "data-empty": true } : {})}
                      >
                        {cell === null ? null : report === undefined ? (
                          <span class="IssueCalendar-day">{cell.day}</span>
                        ) : (
                          link(
                            report,
                            <>
                              <span class="IssueCalendar-day">{cell.day}</span>
                              {title(report)}
                            </>,
                          )
                        )}
                      </li>
                    );
                  })}
                  <li
                    class="IssueCalendar-cell"
                    data-weekly
                    {...(week.weekly === undefined ? { "data-empty": true } : {})}
                  >
                    {week.weekly === undefined
                      ? null
                      : link(
                          week.weekly,
                          <>
                            <span class="IssueCalendar-kind">{props.weeklyName}</span>
                            {title(week.weekly)}
                          </>,
                        )}
                  </li>
                </ol>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
