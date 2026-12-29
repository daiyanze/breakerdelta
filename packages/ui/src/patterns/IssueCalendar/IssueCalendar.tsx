/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";

interface Text {
  text: string;
  lang: string;
}

export interface IssueLink {
  href: string;
  label: string;
  title?: Text;
  note?: string;
  current?: boolean;
}

export interface IssueMonth {
  id: string;
  name: string;
  monthly?: IssueLink & {
    name: string;
    go?: string;
  };
  weeks: readonly {
    days: readonly ({ day: number; report?: IssueLink } | null)[];
    weekly?: IssueLink;
  }[];
}

export interface IssueCalendarProps {
  heading?: string;
  weekName?: string;
  hint?: string;
  weekdays: readonly string[];
  weeklyName: string;
  months: readonly IssueMonth[];
}

const link = (issue: IssueLink, body: JSX.Element | string) => (
  <a
    class="IssueCalendar-link"
    href={issue.href}
    aria-label={issue.label}
    {...(issue.current === true ? { "aria-current": "true" as const } : {})}
  >
    {body}
  </a>
);

const title = (issue: IssueLink) => (
  <>
    {issue.title === undefined ? null : (
      <span class="IssueCalendar-title" lang={issue.title.lang}>
        {issue.title.text}
      </span>
    )}
    {issue.note === undefined ? null : <span class="IssueCalendar-note">{issue.note}</span>}
  </>
);

export function IssueCalendar(props: IssueCalendarProps): JSX.Element | null {
  if (props.months.length === 0) return null;
  return (
    <div class="IssueCalendar">
      {props.heading === undefined ? null : <h1 class="IssueCalendar-heading">{props.heading}</h1>}
      {props.months.map((month) => {
        const { monthly } = month;
        return (
          <section class="IssueCalendar-month" aria-labelledby={`issues-${month.id}`}>
            <header class="IssueCalendar-head">
              {monthly === undefined ? (
                <h2 class="IssueCalendar-name" id={`issues-${month.id}`}>
                  {month.name}
                </h2>
              ) : (
                link(
                  monthly,
                  <>
                    <span class="IssueCalendar-paper">{monthly.name}</span>
                    <div class="IssueCalendar-lead">
                      <h2 class="IssueCalendar-name" id={`issues-${month.id}`}>
                        {month.name}
                      </h2>
                      {title(monthly)}
                    </div>
                    {monthly.go === undefined ? null : (
                      <span class="IssueCalendar-go">{monthly.go}</span>
                    )}
                  </>,
                )
              )}
            </header>
            <div class="IssueCalendar-grid">
              <div class="IssueCalendar-days" aria-hidden="true">
                {props.weekdays.map((name) => (
                  <span>{name}</span>
                ))}
                <span>{props.weekName ?? props.weeklyName}</span>
              </div>
              {month.weeks.map((week) => (
                <ol class="IssueCalendar-week">
                  {week.days.map((cell) => {
                    const empty = cell === null || cell.report === undefined;
                    const report = cell?.report;
                    return (
                      <li class="IssueCalendar-cell" {...(empty ? { "data-empty": true } : {})}>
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
      {props.hint === undefined ? null : <p class="IssueCalendar-hint">{props.hint}</p>}
    </div>
  );
}
