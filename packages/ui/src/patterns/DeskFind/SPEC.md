# DeskFind

## Purpose

A search field over the desk's source groups in the Settings tab
(`apps/web/src/core/pages/desk-tabs.tsx`), two dozen rows and growing. An
island, `/client/DeskFind.island.js`: it hides the `DeskRow`s whose name does
not match. The field is dicranum's (ADR 0046), so the page renders
`<Document dicranum>`.

## Design

- `design/newspaper/README.md`: the data page's fields.
- `design/boards/Admin2.dc.html` (board 24): the rows it narrows.
- Tokens: `space-3` to `space-5`, `ink-2`, `type-small`,
  `control-min-height`.

## Props

- `id`: the field's id, unique on the page.
- `label`, `placeholder`, `count`, `words`: finished text in the page's
  language; `count` and `words` hold `{names}` for the browser to fill.
- `rows`: the ids of the rows it narrows.
- `shown`: drawn from the start, for the catalog; on a page it shows once it
  runs, since it does nothing without script.

## States

- `default`: the field and the count.
- `zh`: Chinese.

## Do not

- Take a row out of the page: a hidden row's fields are still sent, and the
  settings form reads a missing switch as "off".
