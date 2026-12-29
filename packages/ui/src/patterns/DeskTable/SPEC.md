# DeskTable

## Purpose

A table on the desk that is searched and sorted: the scans
(`apps/web/src/core/pages/desk-tabs.tsx`) and the mail's recent sends
(`DeskMail`). An island, `/client/DeskTable.island.js`: the server writes the
first rows, so the table reads without script; the fields and the headings
work once it runs. The table and the fields are dicranum's (ADR 0046), so the
page renders `<Document dicranum>`.

## Design

- `design/newspaper/README.md`: the data page's table and fields, which
  this repeats: thin lines between rows, no box, small bold headings.
- `design/boards/Admin2.dc.html` (board 24): what the Scans tab says of a
  scan. It drew a list; a table since ADR 0046, step 3.
- On a phone each row is a card (dicranum's `narrow="cards"`).
- Tokens: `space-1` to `space-5`, `type-small`, `control-min-height`,
  `--desk-measure`.

## Props

- `id`: unique on the page.
- `label`, `columns`, `search`, `choice`, `words`: finished text in the
  page's language; `words` holds texts with `{names}` for the browser to fill.
- `rows`: each cell has `value`, what the column sorts by, and `text` or
  `lines`, what it shows when that is something else.
- `choice`: the column whose values a list picks from.

## States

- `default`: three scans, one with a source that did not answer, one failed.
- `empty`: no row: the fields go, the table says so.
- `zh`: Chinese headings and fields.

## Do not

- Put a form's fields in a cell: a row the search leaves out is not in the
  page, so its fields would not be sent. `DeskFind` hides rows instead.
- Give it rows that need the server to search them: it holds all of them.
