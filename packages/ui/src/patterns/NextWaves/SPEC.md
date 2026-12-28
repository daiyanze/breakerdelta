# NextWaves

## Purpose

"Read next" at the end of the topic page: other waves, three across, drawn as the
front page draws a story. Used on `/topic/<slug>`. Not an island.

## Design

- `design/system/components/NextWaves/README.md` (owner, 2026-12-22). Not
  on the boards.
- Tokens: the mosaic's (`--mosaic-*`), so a story is one size on both pages.

## Props

- `id`, `title`: the heading's id and text.
- `waves`: in the order to show; each its
  `href`, `title` with its own `lang`, `height`, and, when known, its
  `trend` (heights over the last day) and `meta` (one short line).
- `points`: the heights in a whole day's trend, so a new wave's chart is
  shorter.
- `stacked`: one under another at every width, for a page's rail.

## States

- `default`: three waves.
- `one`: one wave.
- `bare`: neither a trend nor a line is known.
- `long`: a word wider than a phone and a five-digit height.
- `zh`: Chinese text.

## Do not

- Rank or cut here: the page passes what to show.
- Add a note under the heading, a rule, a ground or a frame.
