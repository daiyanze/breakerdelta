# StorySheet

## Purpose

A story's page as a newspaper sets it: the topic page of `apps/web`. It
sets the section's name, the headline and one line under it, centred over
a double rule, then two columns: the story, and a rail with what is known
of the wave. What stands in the columns is the page's own components
(`TopicHeader` with no headline, `NextWaves` stacked). Server-rendered,
not an island.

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

- `id`: the headline's id; it names the article.
- `kicker`: the section's name and its page; left out for a wave with no
  category.
- `title`: the headline with its language.
- `byline`: one line, "6 independent sources, 31 echoes".
- `factsName` and `facts`: the rail's name and its rows, a `label` and a
  `value` each, in the order given.
- `rail`: what stands under the facts.
- `children`: the story.

## States

- `default`: a section, four facts and something under them.
- `plain`: no section, two facts, nothing under them.
- `zh`: Chinese, whose headline sets differently.

## Do not

- Compute a fact here: the page passes finished text.
- Put a second headline of the first level inside it.
- Add a ground or a frame to the rail; the thin line is its only edge.
