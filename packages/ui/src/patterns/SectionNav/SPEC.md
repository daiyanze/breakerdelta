# SectionNav

## Purpose

The front page's section bar: one row of the categories between the
masthead and the news, each name a link to that category's place on the
page, and under a pointer a panel with the category's tallest waves. Used
by the latest front page (`apps/web`). Not an island: the panel opens
with CSS alone.

## Design

- `design/system/components/SectionNav/README.md`: what the owner asked
  for on 2026-12-20 and the choices made from it. Not on the boards.
- Tokens: no group of its own. The panel's columns are the mosaic's
  (`--mosaic-more-column`), a wave's number is the mosaic's small number,
  the panel's first column is half the `rail`, and the panel's frame is
  the language menu's (`paper`, `rule-thin` of `ink`).

## Props

- `label`: the navigation's name.
- `sections`: in the page's order, each with `key`, `name` (in the page's
  language), `href` (the category's place on the page), `count` ("3
  waves"), `all` (the panel's link to the same place) and `waves`, tallest
  first: `href`, `title` with its own `lang`, `height`, `isNew`. A panel
  shows the first `SECTION_NAV_WAVES`. A section with no wave is a link
  with no panel; with no section nothing is drawn.

Every text is finished text in the page's language, rendered as text.

## States

- `default`: eight sections.
- `few`: two sections.
- `one`: one section with one wave.
- `many`: a section with eight waves; its panel shows six.
- `long`: a long headline in a panel; the row grows, nothing is cut.
- `zh`, `ja`: each language's own text.

The open panel is a hover, so no state shows it.

## Do not

- Draw a rule under the row or between the names.
- Put anything in a panel that the page does not also list: the panel is
  for a pointer only, hidden from the keyboard and from assistive
  technology.
- Group or order waves here: the page gives the sections in order.
