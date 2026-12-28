---
title: The front page and a topic page.
summary: Wave height, rising waves, waves going flat, and summary labels.
updated: 2026-12-28
group: reading
order: 11
---

## The front page

The front page is the latest edition: what the site saw at its last run.

The page is set like a newspaper's front page. Every wave of the edition is
on it once.

- **The lead** is the tallest wave: its headline, its summary, how many
  independent sources and echoes it has, and a small chart of its height
  over the last 24 hours (setting `trendHours`). A short chart is a young
  wave.
- **The stories** after it are the next waves that have a summary, up to
  twenty with the lead, tallest first. The page sets them in rows of two or
  three columns with thin lines between, and gives the longest text the
  widest column, so the layout changes with the news. A wave that formed
  on the edition's day is marked **New**. A story shows no height number.
- **Briefs** are every other wave, grouped by category: the wave's height,
  its title and one sentence of its summary when it has one.
- On a site that shows news images (setting `newsImages`), a story shows
  the publisher's own image, loaded from the publisher, shown whole, with a
  link to where it came from. A wave with no image has none.
- One column of the row under the lead is the subscribe form, when the
  site sends email.
- **Before the mainstream press** lists up to four waves the site saw
  before the first mainstream outlet carried them, with how many hours
  earlier.
- **New launches** are new things to try from the launch sites, up to six;
  one source is enough, so they are not waves.

A block with nothing to show is left out. An earlier edition's own page
shows that run in the same layout, and a link under the news leads back to
the latest edition.

Each category has **its own page**, linked from the navigation under the
nameplate: the latest edition's waves of that category, set the same way.

**Back issues**, in the navigation, is a calendar of the reports: each
month's report beside the month's name, each day's daily report in its
cell, named by its tallest wave, and each week's report at the end of its
row. A report ranks its period's waves by the tallest they stood.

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

Each wave has its own page, set like a newspaper story: its section, its
headline and its count of sources and echoes on top, the story in the wide
column, and beside it **the wave in figures**: its height now, its high
water, when it became a wave, how long that took from the first report,
and how far ahead of the mainstream press the site saw it.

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
