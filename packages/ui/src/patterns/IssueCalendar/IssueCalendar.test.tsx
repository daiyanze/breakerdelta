/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import { IssueCalendar, type IssueCalendarProps } from "./IssueCalendar.tsx";

const html = (props: IssueCalendarProps) =>
  renderDocument(<IssueCalendar {...props} />).replace("<!doctype html>", "");

const props: IssueCalendarProps = {
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  weeklyName: "Weekly",
  months: [
    {
      id: "2026-11",
      name: "November 2026",
      monthly: {
        href: "/reports/monthly/2026-11",
        label: "Monthly report, November 2026",
        name: "Monthly report",
        title: { text: "Board <rules> out", lang: "en" },
        note: "16 waves, tallest 196",
        go: "Read the monthly report",
      },
      weeks: [
        {
          days: [
            null,
            { day: 17 },
            {
              day: 18,
              report: { href: "/reports/daily/2026-11-18", label: "Daily report, Wed, Nov 18" },
            },
            {
              day: 19,
              report: {
                href: "/reports/daily/2026-11-19",
                label: "Daily report, Thu, Nov 19",
                title: { text: "創業者", lang: "ja" },
                note: "16 waves",
                current: true,
              },
            },
            { day: 20 },
            { day: 21 },
            { day: 22 },
          ],
          weekly: { href: "/reports/weekly/2026-11-16", label: "Weekly report, Nov 16 to Nov 22" },
        },
        { days: [{ day: 23 }, null, null, null, null, null, null] },
      ],
    },
  ],
};

describe("the back issues as a calendar", () => {
  test("nothing with no month", () => {
    expect(html({ ...props, months: [] })).toBe("");
  });

  test("a month is a section named by its heading; its own report is a strip: a drawn paper, the name, the lead, a line of figures", () => {
    const out = html(props);
    expect(out).toContain(
      '<section class="IssueCalendar-month" aria-labelledby="issues-2026-11">' +
        '<header class="IssueCalendar-head">' +
        '<a class="IssueCalendar-link" href="/reports/monthly/2026-11" aria-label="Monthly report, November 2026">' +
        '<span class="IssueCalendar-paper">Monthly report</span>' +
        '<div class="IssueCalendar-lead"><h2 class="IssueCalendar-name" id="issues-2026-11">November 2026</h2>' +
        '<span class="IssueCalendar-title" lang="en">Board &lt;rules> out</span>' +
        '<span class="IssueCalendar-note">16 waves, tallest 196</span></div>' +
        '<span class="IssueCalendar-go">Read the monthly report</span></a></header>',
    );
    // A month with no report of its own: its name alone.
    const [month] = props.months;
    if (month === undefined) throw new Error("no month");
    const { monthly: _monthly, ...bare } = month;
    expect(html({ ...props, months: [bare] })).toContain(
      '<header class="IssueCalendar-head"><h2 class="IssueCalendar-name" id="issues-2026-11">November 2026</h2></header>',
    );
  });

  test("the page's name first, the eighth column's own name, and a line on how to read it last", () => {
    const out = html({
      ...props,
      heading: "Back issues",
      weekName: "This week",
      hint: "A day opens its report.",
    });
    expect(out).toContain(
      '<div class="IssueCalendar"><h1 class="IssueCalendar-heading">Back issues</h1>',
    );
    expect(out).toContain("<span>Sun</span><span>This week</span></div>");
    expect(out).toContain(
      '</section><p class="IssueCalendar-hint">A day opens its report.</p></div>',
    );
    expect(html(props)).not.toContain("<h1");
    expect(html(props)).toContain("<span>Sun</span><span>Weekly</span></div>");
  });

  test("a week has eight cells: seven days, then the week's report", () => {
    const out = html(props);
    const weeks = out.split('<ol class="IssueCalendar-week">').slice(1);
    expect(weeks).toHaveLength(2);
    for (const week of weeks) expect(week.match(/<li class="IssueCalendar-cell"/g)).toHaveLength(8);
    expect(weeks[0]).toContain(
      '<li class="IssueCalendar-cell" data-weekly>' +
        '<a class="IssueCalendar-link" href="/reports/weekly/2026-11-16" aria-label="Weekly report, Nov 16 to Nov 22">' +
        '<span class="IssueCalendar-kind">Weekly</span></a></li>',
    );
    expect(weeks[1]).toContain('<li class="IssueCalendar-cell" data-weekly data-empty></li>');
  });

  test("a day with a report is a link with its day and its tallest wave; the latest is marked; one without is its number alone", () => {
    const out = html(props);
    expect(out).toContain(
      '<li class="IssueCalendar-cell"><a class="IssueCalendar-link" href="/reports/daily/2026-11-19" ' +
        'aria-label="Daily report, Thu, Nov 19" aria-current="true"><span class="IssueCalendar-day">19</span>' +
        '<span class="IssueCalendar-title" lang="ja">創業者</span><span class="IssueCalendar-note">16 waves</span></a></li>',
    );
    expect(out).toContain(
      'aria-label="Daily report, Wed, Nov 18"><span class="IssueCalendar-day">18</span></a>',
    );
    expect(out).toContain(
      '<li class="IssueCalendar-cell" data-empty><span class="IssueCalendar-day">17</span></li>',
    );
    // A day of another month: an empty cell.
    expect(out).toContain('<li class="IssueCalendar-cell" data-empty></li>');
    expect(out.match(/aria-current/g)).toHaveLength(1);
  });

  test("the weekdays' row is for the eye: a link names its own day", () => {
    expect(html(props)).toContain(
      '<div class="IssueCalendar-days" aria-hidden="true"><span>Mon</span>',
    );
  });
});
