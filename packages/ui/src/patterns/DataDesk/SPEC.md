# DataDesk

## Purpose

The data page of `apps/web` (`/data`): a period's waves as a table the
reader narrows and sorts, two bar charts of the same rows (by peak day, by
category) and a cross table (category by week or day). An island: the
fields narrow the rows in the browser. The server writes all of it, so the
page reads without script, each wave's title a link to its page.

The fields, the table and the charts are dicranum's (ADR
0046), in its newspaper theme; the page that shows this component renders
`<Document dicranum>`. dicranum has no pivot table: `desk.ts` cross-tabulates
the rows and the result goes to dicranum's table. `desk.ts` is pure (rows in,
rows out) and has its own tests.

## Design

- `design/newspaper/README.md`: the owner's decisions of 2026-12-27 (one
  page for the data: tables, charts, fields that filter) and 2026-12-28
  (the sources are listed on the same page).
- Tokens: `ink`, `ink-2`, `hair`, `blue`, `rule-thin`, `space-3` to
  `space-6`, the `display` face, `small`, the front sheet's
  `--front-sheet-sub` and `--front-sheet-title-line`,
  `control-min-height`. dicranum's parts take their colours from its
  newspaper theme, which reads the same tokens.

## Props

Finished strings in the page's language; JSON only, as for every island.

- `id`: unique on the page.
- `rows`: every wave of the period (`DeskRow`: `slug`, `title` with its
  `lang`, `href`, `category` or null, `peak`, `day` as "2026-12-05",
  `sources`, `echoes`, `formed`).
- `categories`: keys in the site's order with their names;
  `uncategorized` names the waves with none.
- `fields`, `table`, `charts`, `cross`, `measures`: the names of the
  parts and their columns. `count`: "{count} shown".
- `heading`: the page's head (`page`, `title` as the first heading,
  `note`); left out where the page has a head of its own.
- `count`: "{count} waves and {echoes} echoes match", filled here.
- `fronts` and `surges`: the names and notes of the two lists worked out
  in `desk.ts` (a day's tallest wave and its part of the day's heights; a
  day a category had at least twice its mean of the other days); either
  left out is not shown.
- `echoes` and `reach`: the waves' echoes (a wave, a source group, when
  it was first seen, as indexes) and the words of what `echoes.ts` counts
  from them: a field that narrows by source group, the groups with the
  most echoes, who reports early (median hours behind a story's first
  echo, four stories at least), how long a story stays warm (the share of
  its first 72 hours in each 6), how a story spread (groups joined by each
  step), and a column of echoes by day in the table. Without `echoes`
  none of these shows.
- `named`: the words of what is counted by company, shown when
  `echoes.companies` names any (an echo row's fifth part holds the
  companies its title names): a field that narrows by company, the
  companies named most, and who is named more (a company's echoes of the
  last 7 days as a full dot, of the 7 days before as a hollow one). The
  page gives the companies and decides what names one; this component
  only counts.
- `words`: what dicranum's parts say (paging, the date picker, the menus).
  A text with a `{name}` is filled in the browser, since a function
  cannot be a prop of an island.

## States

- `default`: eighteen waves over three weeks, four categories.
- `echoes`: the same waves with their echoes: the group field, the four
  counts from echoes and the table's small columns.
- `empty`: no wave yet.

## Do not

- Do not add a number the code did not compute (invariant 1): the desk
  counts and sums the rows it is given, nothing else.
- Do not import dicranum anywhere but in a pattern of `@bd/ui`.
- Do not pass a function or a `VNode` as a prop.
