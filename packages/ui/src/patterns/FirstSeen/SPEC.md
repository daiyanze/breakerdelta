# FirstSeen

## Purpose

"Who had it first" on the topic page: one row a source, in the order they
reported the story, with the moment it became a wave between them, and
every other report behind a button. Used on `/topic/<slug>`. Not an
island: the rest is a `<details>`.

## Design

- `design/system/components/FirstSeen/README.md` (owner, 2026-12-22). Not
  on the boards.
- Tokens: `TOPIC` in `src/tokens/supplement.ts` (`--topic-time-column`,
  `--topic-source-column`), and the mosaic's headings.

## Props

- `id`, `title`: the heading's id and text.
- `rows`: oldest first; each a time, a source's name, its own headline with
  its `lang`, its `href` and a `count` of its reports. No `href`: the
  headline is text.
- `wave`: when it became a wave, `before` the row of that index (the number
  of rows: after them all), and a sentence of what that was worth.
- `rest`: the reports not in the rows and the button's two texts; left out
  when there is none.
- `open`: starts unfolded, for the catalog.

## States

- `default`: four sources, the wave before the last, two more reports.
- `open`: the same, unfolded.
- `wave-last`: every source came before the wave, and nothing more.
- `no-link`: reports with no address a page may link to, and no wave.
- `long`: a source and a headline wider than a phone.
- `zh`: Chinese text.

## Do not

- Let a model write a source name, a headline or an address here.
- Give the rows a rule, a ground or a frame.
