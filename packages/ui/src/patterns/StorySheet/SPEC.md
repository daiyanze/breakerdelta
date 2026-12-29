# StorySheet

## Purpose

A story's page as a newspaper sets it (owner's prototype, 2026-12-28): the
topic page of `apps/web`. A line with the section and its page and the way
back, then the headline, the summary's first sentence and one line of
counts, centred over a double rule. Below, two columns: the story with
what each source wrote, day by day, and a rail with the wave's chart, its
facts, who reported first, where the echoes came from and the section's
other stories. Under both, the stories before and after this one. The
story itself is the page's own component (`TopicHeader` with no headline),
whose text this pattern sets in two columns with a drop capital.
Server-rendered; only the chart is an island (`StoryChart.island.tsx`).

## Design

- `design/newspaper/README.md`: the owner's decisions of 2026-12-27 and
  2026-12-28 (a page reads as a newspaper, thin lines between columns) and
  the story page's measures.
- Tokens: `ink`, `ink-2`, `hair`, `blue`, `rule-thin`, `rule-heavy`,
  `space-1` to `space-6`, the `display` face, `small` and `label`. From
  `src/tokens/supplement.ts`: `STORY_SHEET` (`--story-sheet-*`), the front
  sheet's headline sizes and gutter (`--front-sheet-*`), the two-column
  breakpoint (`TWO_COLUMNS_FROM`).

## Props

Finished strings in the page's language.

- `id`: the headline's id; it names the article, and `<id>-reports` names
  the reports.
- `kicker`: the section's name and its page; left out for a wave with no
  category. `back`: the way to the front page, at the line's end.
- `title`: the headline with its language. `deck`: one sentence under it.
- `byline`: one line, "6 independent sources, 31 echoes".
- `chart`: `heights` oldest first, `echoes` as places in the span (0 to
  1), `from` and `to` in words. Fewer than two heights draw nothing.
  With `times` (one a height, in words) and `told` ("Height {height},
  {time}") the chart is the `StoryChart` island of this folder: a pointer
  or the arrow keys put a mark at a run and a line under it tells that
  run. Without them it is the drawing alone.
- `factsName` and `facts`: the facts' name and rows, a `label` and a
  `value` each, in the order given.
- `first`: the earliest sources, a `source` and `when` each.
- `sources`: a `source`, its `count` in words and its `share` of the
  largest (0 to 1), which is the bar's length.
- `same`: other stories, an `href`, a `title` and a `note` each.
- `rail`: anything else, at the rail's end.
- `reports`: `days` of rows (`time`, `source`, `tag`, `title`, `href`);
  `rest` holds the days behind the button named `all`. A row with no
  `href` is its words alone.
- `pager`: `previous` and `next`, a `label`, an `href` and a `title` each.
- `children`: the story.

## States

- `default`: the whole page of the prototype.
- `bare`: the facts and something of the page's own, nothing else.
- `plain`: no section, two facts.
- `imported`: a topic from before 1.0: no byline, a note in a box, facts
  that link to the old editions.
- `zh`: Chinese, whose headline and text set differently.

## Do not

- Compute a fact here: the page passes finished text and numbers.
- Make an address a link here unless the page passed `href`; the page
  decides which addresses are web addresses.
- Put a second headline of the first level inside it.
- Add a ground or a frame to the rail; the thin line is its only edge.
