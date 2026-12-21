# SectionNav

## Purpose

The front page's section bar: one row of the categories between the
masthead and the news. A name is a link to that category's place on the
page; the chevron beside it is a button that opens the category's panel
(its tallest wave with a summary, and its next waves), which a pointer on
the item opens too. Used by the latest front page (`apps/web`). Not an
island: the button is a `<details>` drop-down menu (`runtime/menu.ts`),
which the loader closes on Esc or a click outside.

## Design

- `design/system/components/SectionNav/README.md`: what the owner asked
  for on 2026-12-20 and the choices made from it. Not on the boards.
- Tokens: `SECTION_NAV` in `src/tokens/supplement.ts` (`--section-nav-*`):
  the wait before a panel under a pointer opens or goes, the fade and the
  slide, the lead's measure and its summary's lines. The rows' column, the
  numbers and the titles are the mosaic's (`--mosaic-*`); the panel's first
  column is half the `rail`, its frame the language menu's (`paper`,
  `rule-thin` of `ink`), the lead's height block `on-sun` on `sun`.

## Props

- `label`: the navigation's name.
- `leadLabel`, `moreLabel`: the words over a panel's lead and its rows.
- `heightLabel`: the words beside the lead's height.
- `sections`: in the page's order, each with `key`, `name` (in the page's
  language), `href` (the category's place on the page), `toggle` (the
  chevron button's name), `count` ("3 waves"), `all` (the panel's link to
  the same place) and `waves`, tallest first: `href`, `title` with its own
  `lang`, `height`, `isNew` and, for the first, `summary`. The first wave
  is the panel's lead; the next `SECTION_NAV_MORE` are rows. A section
  with no wave is a link with no button; with no section nothing is drawn.
  A section may carry its own `leadLabel` and `moreLabel`, and a row may
  leave out `height`: then it shows no number, and the lead no height
  block. The 新品 section (new launches, owner 2026-12-21) is such a
  section: its rows are launches, not waves.
- `open`: the key of the section whose panel starts open. The catalog's;
  a page never passes it.

Every text is finished text in the page's language, rendered as text.

## States

- `default`: eight sections, every panel shut.
- `open`: the first section's panel open, its lead with a summary.
- `few`: two sections.
- `one`: one section with one wave.
- `many`: a section with eight waves; its panel shows the lead and five.
- `long`: a long headline in a panel; the panel grows, nothing is cut.
- `launches`: the 新品 section first, its panel open: its own labels,
  rows with no number, no height block.
- `zh`, `ja`: each language's own text, a panel open.

A panel under a pointer is a hover, so no state shows it; `open` shows
the same panel.

## Do not

- Draw a rule under the row or between the names, or a shadow under the
  panel.
- Open a panel from a pointer alone: the chevron's button stays, for a
  touch screen and the keyboard.
- Group or order waves here: the page gives the sections in order.
