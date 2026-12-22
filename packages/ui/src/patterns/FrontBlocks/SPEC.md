# FrontBlocks

## Purpose

The blocks under the front page's news: the waves seen before the
mainstream press, the report's guide, the week's tallest waves, the top wave
of each section and the new launches. Used by the front page (`apps/web`).
Not an island.

## Design

- `design/system/components/FrontBlocks/README.md` (owner, 2026-12-22). Not
  on the boards.
- Tokens: `FRONT_BLOCKS` in `src/tokens/supplement.ts`
  (`--front-blocks-*`), and the mosaic's headings (`--mosaic-*`).

## Props

Each block is left out when it has nothing to show. Titles are finished
text; an item's title carries its own `lang`.

- `early`: `title`, `unit` ("hours") and `items` with `hours`.
- `guide`: `title`, the reports' `links` in a navigation named `label`, and
  `paragraphs`, each a sentence and the `waves` it is about; none leaves the
  title and the links.
- `week`: `title` and `items` with their peak as `height`.
- `sections`: `title` and `items`, each with the `id` the section bar leads
  to, the section's `name` and its tallest wave.
- `launches`: `id`, `title` and `items` with an optional `note` and a `meta`
  line.

## States

- `default`: every block.
- `noGuide`: the reports' name and links alone.
- `weekOnly`: no wave has a category, so the week has the row.
- `past`: an earlier edition's page.
- `zh`: Chinese text.

## Do not

- Add a note under a heading.
- Rank or cut anything here: the page passes what to show, in order.
- Draw a rule, a ground or a frame.
