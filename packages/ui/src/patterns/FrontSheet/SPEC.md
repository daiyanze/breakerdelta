# FrontSheet

## Purpose

A newspaper page of stories: the site's front page and each section's page
(`apps/web`). It draws the plan the page's layout algorithm made
(`apps/web/src/core/pages/sheet.ts`): bands of modules on a six-column
sheet, the subscribe form as one module, and the briefs after them.
Server-rendered, not an island; the subscribe form inside it is
`SubscribeForm`'s island.

## Design

- `design/newspaper/README.md`: the owner's decisions of 2026-12-27 and
  2026-12-28 (news only, stories of different sizes in text columns, thin
  lines between columns, no wave number in a story's line, the subscribe
  module of a fixed size, the briefs as an index) and the sheet's measures.
- Tokens: `ink`, `ink-2`, `hair`, `blue`, `red`, `tint`, `rule-thin`,
  `rule-heavy`, `space-1` to `space-7`, the `display` and `body` faces,
  `small` and `label`. From `src/tokens/supplement.ts`: `FRONT_SHEET`
  (`--front-sheet-*`), the two-column breakpoint (`TWO_COLUMNS_FROM`), the
  CJK headline weight and tracking, `--control-hit-pad`.
- The small chart is `WavePeek`'s `AreaChart` on its `area`
  geometry: pale water, one blue line, all of a page's charts on one scale.
- A news image follows ADR 0031: the publisher's, hotlinked with no
  referrer, whole in a 16:9 frame, nothing over it, its credit under it.

## Props

Finished strings in the page's language.

- `name`: the section's accessible name.
- `banner`: the first story's headline, deck and line run across the
  sheet, and its module sets the text alone.
- `bands`: rows of cells. A cell has `span` (2, 3 or 4), its `stories`
  (`story` and `role`: `lead`, `main`, or `sub` for a shorter story under
  another) or `subscribe: true`.
- A story: `href`, `title` and optional `deck` and `text` (paragraphs)
  with their language, `trend`, `meta` ("6 sources, 31 echoes"), `fresh`
  ("New") and `image` with its credit.
- A story's `wire`: what the others wrote (`title`, `items` of `source`,
  `title` and an optional `href`, and `all`, the link's text to the story's
  page), set under its text.
- `heading`: a section's head (`page`, `title`, `note`); the title is the
  page's `h1`.
- `points`: heights in a whole day's trend.
- `subscribe`: `SubscribeForm`'s props; with `art` Breaker carries a
  letter over the form. Left out, a subscribe cell is empty.
- `briefs`: `title`, `note` and `groups` (`name`, `count`, `rows` of
  `href`, `title`, `height` and an optional one-sentence `summary`).

- `peek` (the sheet's and each story's): with both, a story's chart is the
  `WavePeek` island, which tells the wave's echoes hour by hour when it is
  pointed at or opened (owner, 2026-12-22); without, the chart only shows.

## States

- `default`: a full page in English: lead with a picture, modules of every
  width, stories under others, the subscribe module, the briefs.
- `banner`: the first wave far taller than the next.
- `zh`: Chinese text, whose headlines and justified text set differently.
- `section`: a section's page, its head over the bands.
- `few`: two stories and no form: a young site's page.

## Do not

- Decide here what is news or how wide a story is: the page's plan does.
- Put text over an image, crop it, or draw a stand-in for a wave with none.
- Show a wave height in a story's line; the briefs have it.
- Add a frame or a ground to the subscribe module.
