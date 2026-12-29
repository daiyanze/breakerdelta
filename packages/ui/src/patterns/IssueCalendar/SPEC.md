# IssueCalendar

## Purpose

The back issues of `apps/web` (`/reports`) as a calendar: which daily,
weekly and monthly reports there are, each a link, each named by its
tallest wave. Server-rendered, not an island: every cell is a plain link.

## Design

- `design/newspaper/README.md`: the owner's decision of 2026-12-28 (the
  reports are part of the back issues: a month's report on top, a calendar
  whose days open the daily reports and whose eighth column is the week's
  report) and the calendar's measures.
- Tokens: `ink`, `ink-2`, `hair`, `blue`, `red`, `rule-thin`,
  `rule-heavy`, `space-1` to `space-7`, the `display` face, `small` and
  `label`. From `src/tokens/supplement.ts`: `ISSUE_CALENDAR`
  (`--issue-calendar-*`), the front sheet's headline sizes
  (`--front-sheet-*`), the two-column breakpoint (`TWO_COLUMNS_FROM`).

## Props

Finished strings in the page's language.

- `heading`: the page's name, its first heading; left out where the page
  has one of its own.
- `weekdays`: seven names, Monday first. `weeklyName`: the name in a
  week's cell ("Weekly"); `weekName`: the eighth column's name over the
  weeks ("This week"), `weeklyName` when left out.
- `months`: newest first. A month has its `id` ("2026-12"), its `name`,
  its own report (`monthly`, with `name` on the drawn paper and `go` at
  the strip's end) and its `weeks`: seven days, null for a day of another
  month, and the week's report.
- A link: `href`, `label` (its accessible name: the kind and the period),
  `title` (the tallest wave, when it is still on the site), `note` (a
  small line of figures) and `current`.
- `hint`: one line under the last month.

## States

- `default`: two months, the newer one still running, the older with its
  monthly report and days before the site's first report.
- `first`: a site's first day: one report.
- `zh`: Chinese names.

## Do not

- Work out a calendar here: the page passes the weeks.
- List a day with no report on a phone; show its number only in the grid.
- Fill a day's cell with a ground or frame it; thin lines are its edges.
  Only the week's cell stands on the tone.
