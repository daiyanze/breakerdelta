# ReportIssue

## Purpose

One report as a page to read: the guide article, the period's tallest wave
as the lead, three highlights, the waves by section with their summaries,
the rest as briefs, and the earlier reports. Used by the daily, weekly and
monthly report pages (`apps/web`). Not an island.

## Design

- `design/system/components/ReportIssue/README.md`: what the owner asked
  for on 2026-12-20. Not on the boards.
- Tokens: `REPORT_ISSUE` in `src/tokens/supplement.ts` (`--report-issue-*`):
  the measure of running text and an item's number column. Type sizes,
  the lead's block of `sun` and the briefs' columns are the mosaic's
  (`--mosaic-*`) and the index's (`--index-*`).

## Props

- `name`: the section's name, read out; finished text.
- `guide`: `label` ("Guide"), the article's `headline` and `paragraphs`
  in `lang`, each paragraph with `refs` (the waves it is about, as links
  under it; none draws no list) and an optional `image` (a `NewsImage`
  beside it: above the words on a phone, beside them on a wide page, at
  the end of one paragraph and the start of the next), `refsLabel` (the list's name, read out)
  and `note` (who wrote it and how it was checked); left out when the
  report has none.
- `lead`: the tallest wave: `href`, `title` and `summary` with their own
  `lang`, `height` (its peak), `isNew`, `meta`, an optional `image` (a
  `NewsImage`, left of the words on a wide page), and `label` ("Lead") and
  `heightLabel`.
- `highlights`: `title` and `items`; at most `REPORT_HIGHLIGHTS` are drawn,
  each with its `image` above it when it has one.
- `contents`: `title` and `label` of the index of sections; drawn only
  when there are two entries or more (the briefs count as one).
- `sections`: `id`, `name`, `count` and `items`, in the order given, one
  section under another, each across the page with its waves two across on
  a wide page (owner, 2026-12-21: a short section beside a long one left a
  hole). A section's items draw no image.
- `briefs`: `id`, `title`, `note` and `items` (title and number only).
- `archive`: `title` and `items` (`href`, `label`).

Every text is finished text in the page's language, rendered as text.

## States

- `default`: no guide; lead, three highlights, two sections, briefs,
  earlier reports.
- `guide`: with the guide article.
- `images`: the guide, the lead and the highlights with news images; one
  highlight and one paragraph with the wave's own picture, the last
  paragraph with none.
- `one`: the lead alone, with no summary.
- `few`: one section and no briefs, so no index.
- `zh`: Chinese text.

## Do not

- Draw a rule, a frame or a shadow, or give an item a ground: only the
  lead has one.
- Order, group or cut waves here: the page gives each list in order.
- Write a word of the guide here, or show one without its note.
