# WavePeek

## Purpose

A wave's small area chart that tells what is under it: the height at an
hour and the echoes collected by then. An island, used beside the numbers
of the front page's stories (`Mosaic`). `AreaChart` is the drawing alone,
for the blocks where a chart sits in a link or only shows (`NextWaves`,
`ReportIssue`).

## Design

- `design/system/components/WavePeek/README.md` (owner, 2026-12-22). Not on
  the boards.
- `--wave-peek-area`, the chart's height, is set by the block around it;
  the panel's widest is `--mosaic-peek`.
- `peek.ts`: what each hour tells, from the public API's topic.

## Props

- `drawn`: the chart, from `Mosaic/area.ts`.
- `heights`: the heights, oldest first; `until`: the last one's run.
- `api`: the wave's address in the site's API, read once, when it is first
  opened.
- `label`: the button's name. `more`: the line for the echoes not named,
  with `{count}`.
- `lang`, `timeZone`: how the time is written.

## States

- `default`: a whole day. `young`: a few hours. `one`: one run.

What it tells when open needs the API, so it is no state.

## Do not

- Put it inside a link: it is a button and holds links.
- Fetch before the reader opens it.
- Show a height the chart smoothed: the panel tells the run's own.
