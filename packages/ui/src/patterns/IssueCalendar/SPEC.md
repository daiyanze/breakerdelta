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

- `weekdays`: seven short names, Monday first. `weeklyName`: the eighth
  column's name.
- `months`: newest first. A month has its `id` ("2026-12"), its `name`,
  optionally its `monthly` report (a link with the report's `name`), and
  its `weeks`: seven `days` (null for a day of another month, else `day`
  and optionally its `report`) and optionally the `weekly` report.
- A link: `href`, `label` (its accessible name: the kind and the period),
  optionally the tallest wave's `title` with its language, and `current`
  for the period the latest run is in.

## States

- `default`: two months, the newer one still running, the older with its
  monthly report and days before the site's first report.
- `first`: a site's first day: one report.
- `zh`: Chinese names.

## Do not

- Work out a calendar here: the page passes the weeks.
- List a day with no report on a phone; show its number only in the grid.
- Fill a cell with a ground or frame it; thin lines are its edges.
