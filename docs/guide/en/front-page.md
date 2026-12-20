---
title: The front page and a topic page.
summary: Wave height, rising waves, waves going flat, and summary labels.
updated: 2026-12-11
group: reading
order: 11
---

## The front page

The front page is the latest edition: what the site saw at its last run.
The lead tile names the edition.

- **The tiles** are the eleven tallest waves, read left to right and top to
  bottom by height. The largest is the lead, a row of its own, with its
  wave height on the yellow block at its foot. The lead and the six wide
  tiles after it show the first lines of the wave's summary, when it has
  one in the page's language. On a site that shows news images (setting
  `newsImages`), the lead has the wave's image at its left and a wide
  tile has it above its words: the publisher's own image, loaded from the
  publisher, shown whole, with a link to where it came from. A wave with
  no image is a tile of words. A
  warm tile formed today, a grey one is going out, a blue one is neither.
- **The last tile is not a wave**: it is the subscribe form when the site
  sends email.
- **More waves** under the tiles lists the next ones by height (on a site
  that shows news images, the first eight as small tiles with their image), with "See
  all of today's waves", which opens the whole ranking.
- **Daily, weekly, monthly** are three reports: the tallest waves of the
  day, the week (from Monday) and the month, each by the tallest it stood
  at a run in that period, with how many waves were up and how many of
  them formed in it. A tile opens its report, a page to read: a guide
  a model wrote to say what the period was about (when one has been
  written, with links to the waves each paragraph is about), the lead
  wave with its summary, three highlights, the next waves grouped by
  category with their summaries and source counts, the rest as one-line
  briefs, and links to the reports before it. Code ranks the waves from
  each run's wave heights, and the summaries are the ones on each wave's
  own page. All three are also under **Reports** in the navigation.
- **The section bar** under the masthead names the categories that have a
  wave now, always in the same order. A name jumps to that category under
  **Sections** lower on the page. Resting the pointer on a name, or
  pressing the arrow beside it (also with a tap or the keyboard), opens a
  panel: the category's tallest wave with its summary and height, and up
  to five more of its waves. Esc or a click elsewhere closes it. On a
  phone the bar is the row of names alone.
- **Sections** groups the waves by category, one item per category that
  has a wave now, in the order of their tallest wave: the tallest as a
  headline, up to two more under it. A wave with no category is in none.

An earlier edition's own page shows that run in the same tiles. Its lead
names the edition and its day, the list under the tiles has the way back
to the latest edition, and the list under the tiles holds every other wave
of that run.

The **tide table** has its own page, "Tide table" in the navigation. It
shows what became a wave today, at the hour it formed, or the waves still
up from the last 24 hours or 7 days. On a day with fewer than 2 new waves
(setting `tideMinWaves`) it draws no chart for today and says so.

The sea state is calm with fewer than 2 waves formed today, moderate with 2
or 3, and choppy with 4 or more. It is a fixed rule of the design, not a
setting.

## Wave height

The number beside every headline is the wave's height. It has no unit: it
only means something next to other waves. Code computes it at every run
from four things:

- **Echoes**: how many items mention the story.
- **Sources**: how many independent sources they come from. Each source
  after the first adds half again to the height by default (setting
  `sourceBonus`).
- **Attention**: points, stars and replies, where the source reports them.
  Attention counts on a log scale, so one very popular item cannot carry a
  wave alone.
- **Freshness**: each echo counts half as much every 24 hours by default
  (setting `halfLifeHours`).

So with nothing new, a wave's height only goes down. Adding an echo from a
new independent source never lowers it.

## Rising and going flat

A wave is **rising fast** when its height is at least 50% above its height
24 hours earlier, by default (setting `risingPercent24h`). It is counted
once when it crosses that line, not again at every run while it stays
above it.

A wave **goes flat** after 7 days with no new echo, by default (setting
`calmAfterDays`). It leaves the front page, and its page stays. A new echo
brings it back up.

## A topic page

Each wave has its own page.

- **The header** gives its height and rank, or its peak once it has gone
  flat.
- **The life of a wave** charts its height at each run, and marks when it
  formed, peaked, got a new or corrected summary, and went flat.
- **What happened** is the summary, in the reader's language.
- **The clippings** are its echoes: every one links to the item the site
  actually fetched, with the source's own headline. The first marks where
  the story started.
- **Also up right now** lists 3 other waves by default (setting
  `relatedWaves`).

## Summaries and their labels

A summary is written when a topic becomes a wave, and written again once 5
new echoes have come in by default (setting `rewriteAfterNewEchoes`). At
most 3 summaries are written per run by default (setting
`summariesPerRun`), so a new wave may wait a run or two for its summary.

A published summary is never edited. A new version, a correction or a
withdrawal is a new record, and the topic page shows it. A summary can carry two labels, which code adds, never the model:

- **Unverified**: the summary names a person or a company in connection
  with an appointment or dismissal, a lawsuit, or an accident or casualty,
  and fewer than 2 first-hand sources back it, by default (setting
  `factGateFirstHandSources`); or a name or a figure in its headline or
  text appears in none of the sources it cites. The note under it says
  which.
- **Source text not read**: the summary rests on the sources' titles and
  descriptions only.
