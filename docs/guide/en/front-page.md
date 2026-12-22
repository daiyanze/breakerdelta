---
title: The front page and a topic page.
summary: Wave height, rising waves, waves going flat, and summary labels.
updated: 2026-12-11
group: reading
order: 11
---

## The front page

The front page is the latest edition: what the site saw at its last run.

- **The lead** is the tallest wave: its headline, one sentence of its
  summary, how many independent sources it has, its height, and a small
  chart of its height over the last 24 hours (setting `trendHours`). Hover
  over a chart, or tap it, to see the height at that hour and the latest
  echoes collected by then, each a link to its source.
- **Rising now** holds the waves that are up from 24 hours ago or were not
  waves then, by height, each with the same small chart: five with a
  sentence of their summary, then up to nine as a number and a title. A
  short chart is a young wave. When no wave is rising, the next tallest
  stand there as **More waves**. The link under them opens the whole
  ranking. One tile is the subscribe form, when the site sends email.
- On a site that shows news images (setting `newsImages`), the lead and the
  five waves after it show the publisher's own image, loaded from the
  publisher, shown whole, with a link to where it came from. A wave with no
  image has none.
- **Before the mainstream press** lists up to four waves the site saw
  before the first mainstream outlet carried them, with how many hours
  earlier.
- **The report's guide**: the headline a model wrote for today's report (or
  this week's, before today's is written) and the first sentence of up to
  two of its paragraphs, each with the waves it is about. The links beside
  it open the **daily, weekly and monthly reports**, which rank each
  period's waves by the tallest they stood. They are also under **Reports**
  in the navigation.
- **Tallest this week** is the weekly report's first five, by that peak.
- **Top of each section** is the tallest wave of each category that has one
  now. A wave with no category is in none.
- **New launches** are new things to try from the launch sites, up to six;
  one source is enough, so they are not waves.
- **The section bar** under the masthead names the categories that have a
  wave now, always in the same order. A name jumps to that category under
  **Top of each section**. Resting the pointer on a name, or pressing the
  arrow beside it (also with a tap or the keyboard), opens a panel: the
  category's tallest wave with its summary and height, and up to five more
  of its waves. Esc or a click elsewhere closes it. On a phone the bar is
  the row of names alone.

A block with nothing to show is left out. An earlier edition's own page
shows that run in the same layout, without the reports and the sections:
its lead names the edition and its day, every other wave of that run is
listed, and the link under them leads back to the latest edition.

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

- **The summary** is right under the headline, in the reader's language,
  with the wave's news image beside it when it has one, then any
  correction, and the earlier versions behind one button.
- **The wave** is its height at each run. Drag the mark, or use the arrow
  keys, to see the height, the time, the sources and the latest echo at
  that run. A wave
  that went flat starts at its peak.
- **Who had it first** lists the sources in the order they reported the
  story, each with its own first headline and a link to the item the site
  actually fetched, and marks when the story became a wave. One button
  opens every other echo.
- **Read next** lists 3 other waves by default (setting `relatedWaves`).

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
