# OldIssues

## Purpose

The archive of the program before 1.0 (ADR 0029, item 9) as newspaper
pages: the list of its days, and one day's old edition. Nothing measured
is shown: no height, rank or count of sources. Server-rendered, not an
island.

## Design

- `design/newspaper/README.md`, "The archive before 1.0" (owner's
  prototype, 2026-12-29).
- The list of days: a month's name in its own column beside its days on a
  wide page, over them on a phone. A day is a large numeral with its
  weekday, its first title in the display face, the next titles on one
  quiet line, and its count at the end (hidden on a phone). Dotted lines
  between days, a thin rule between months.
- One day: a newspaper page's head (the way back, the day, a note), one
  centred sentence, then the entries numbered in one column, each with one
  sentence and a tag: red for a topic's first appearance, quiet for a
  later one. A day with several old editions names each over its entries;
  the numbers run on.

## Props

- `back`: the way back on its own line (the list of days).
- `months`: the list of days, by month; a day's `title`, `more`, `count`.
- `head`, `lede`: one day's head and sentence.
- `editions`: the day's old editions and their entries (`title`,
  `summary`, `tag`).
- `pager`: the days before and after.

## States

`days`, `day`, `two-editions`, `long` (a long title and an address with no
space wrap), `zh`.

## Do not

- Do not show a height, a rank, a chart or a count of sources: the old
  program measured none of them by today's rules.
- Do not link a day's other titles; the day's page lists them.
