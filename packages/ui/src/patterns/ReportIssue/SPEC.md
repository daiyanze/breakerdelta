# ReportIssue

## Purpose

One report as an article to read: each paragraph with the waves it is about
beside it, then the period's other waves and its new launches; at the start
of a wide page, the kinds of report and the past issues. Used by the daily,
weekly and monthly report pages (`apps/web`). Not an island.

## Design

- `design/system/components/ReportIssue/README.md`: the redesign the owner
  approved on 2026-12-22. Not on the boards.
- Tokens: `REPORT_ISSUE` in `src/tokens/supplement.ts` (`--report-issue-*`):
  the columns, the measure and the article's type sizes. The headline, the
  numbers and the section headings are the mosaic's (`--mosaic-*`).

## Props

- `heading`, `lede`, `top`, `categories`, `fresh` (owner's prototype,
  2026-12-28): the newspaper's page. A head with a way back to the back
  issues, the kind's name as the one `h1` and the period; one sentence of
  the period's figures; the kinds on a line. The article (its title an
  `h2`) and under it the tallest waves, ranked with a numeral, a sentence
  and their figures, in a wide column; a rail behind a thin rule with the
  waves by category as bars and the newly formed waves. The past issues
  open from one line under the kinds at every width.

- `id`: the headline's id, which names the article.
- `kinds`: `label` (read out) and `items` (`href`, `label`, `current`).
- `archive`: `title` (read out), `toggle` (the phone's closed line) and
  `items` (`href`, `period`, an optional lead `title` with its `lang`,
  `current`), newest first. A column that stays in view on a wide page, a
  closed list on a phone. Left out, or with no item, only the kinds.
- `period`: the line over the headline.
- `title`: the headline, with its `lang`.
- `image`: `src`, `width`, `height` and `credit` (`text`, `href`): beside the
  first paragraph, whole, the credit under it; that paragraph's waves then
  go under its words. Left out, no picture.
- `parts`: the paragraphs: `text` with its `lang` (left out for a wave with
  no summary) and `waves` (`href`, `title`, `height`, an optional `trend`
  drawn as an area). The first is set larger.
- `wavesLabel`: the name of a paragraph's list of waves, read out.
- `points`: heights in a whole day's trend.
- `note`: who wrote it, one line.
- `others`: `title`, `waves`, and the button's `all` and `fewer`: the first
  `REPORT_OTHERS`, the rest behind the button.
- `launches`: `id`, `name` and `items` (`href` to where it was seen,
  `title`, an optional `note`, `meta`, an optional `wave` link). No number:
  a launch is not a wave.
- `pager`: `label` (read out), `earlier` and `later` (`href`, `label`) at
  the two ends of the last line; with neither, no line.

Every text is finished text in the page's language, rendered as text.

## States

- `sheet`: the newspaper's page, with the head, the ranked waves and the rail.

- `default`: three paragraphs, past issues, other waves.
- `image`: with a news image.
- `launches`: with two new launches.
- `many`: more other waves than are shown at once.
- `one`: one wave with no summary, no other issue.
- `zh`: Chinese text.

## Do not

- Draw a rule, a frame or a shadow, or explain a heading with a caption.
- Crop the image or set anything over it.
- Order or cut waves here beyond the button: the page gives each list.
