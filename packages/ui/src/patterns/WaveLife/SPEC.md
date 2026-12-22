# WaveLife

## Purpose

"The life of a wave" (#126): one wave's height at every scan as one area of
water, with a mark the reader drags to see the height, the time and the
sources at that scan. Used on `/topic/<slug>`, under the `TopicHeader`.
`WaveScrub` in it is an island.

## Design

- `design/system/components/WaveLife/README.md` (owner, 2026-12-22). It
  replaced boards 03 and 04 for this part of the page.
- Tokens: `LIFE` in `src/tokens/supplement.ts` (`--life-*`), and the front
  page's lead number (`--mosaic-front-number`).
- The geometry is `life.ts`. The curve is smoothed and shows no height
  that was not reached; the number at the mark is the run's own. More than `MAX_POINTS` points are thinned; the ends, the peak,
  the trough and the mark's start are kept.

## Props

- `id`, `name`: the heading, read out and not shown.
- `points`: the wave at each scan, oldest first: `at`, `height`, `time` in
  words, `says`, one line on what was known then, and `found`, the title of
  the latest echo collected by then, when there is one.
- `start`: the instant the mark starts at.
- `flat`: the wave is over; its line is grey.
- `events`, `table`, `summary`: the same in words, read out.
- `label`, `hint`: the name of the control and the line under the water.

## States

- `default`: board 03's topic.
- `one`: one scan: level water, nothing to drag.
- `none`: no scan.
- `skewed`: a height far over the others, as on the live board.
- `flat`: a wave that is over, the mark at its peak.
- `long`: sixty days, thinned.
- `zh`: Chinese text.

## Do not

- Put the number or a label over the curve: it stands on the water under it.
- Say another number of sources than the topic has.
- Make the mark the only way to a moment: the list and the table have all.
