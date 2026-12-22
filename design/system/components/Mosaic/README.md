# Mosaic

The front page's news (owner, 2026-12-22, the sixth design of the
redesign). Not on the boards. The name is from the design it replaced
(2026-12-19, "B2"), a mosaic of coloured tiles.

## What the owner asked for

- Waves drawn as small area charts that take little room; no drawn seas.
- Few words: one sentence of a summary, a short line of sources, no note
  under a heading.
- Waves going out and waves that did not move are not on the front page.
- A picture only where there is a news image, shown whole.
- Decoration never crowds the text; Delta and Breaker stay.
- Since 2026-12-13: no rule between sections. Since 2026-12-20: Delta lies
  flush on the roof of the newsstand that is the subscribe button.

## The page

| Part | From 1200 | From 960 | Below |
| --- | --- | --- | --- |
| lead | words left, image 400 wide at the right; with no image the words have the row | the same | words, number, image |
| stories | three across, the subscribe form the sixth | two across | the first two whole, the rest compact |
| rows | three across | two across | one column |

A story: its number with the chart over it beside the image, or with no
image the number and the chart in a row; then the headline, one sentence and
the line of sources with the image's credit. A compact one is the number
over its chart, the title and the sources, and a small image.

## The chart

A `WavePeek`: a pale area under one smooth line, of the wave's height at
each run of the
last 24 hours (`trendHours`), on one scale for all the stories, so they
compare; the lead has its own scale. A wave younger than that starts at 0
and its chart is as long as its part of the day. The number beside it says
the height and the line says the change. Hovering or tapping the chart
opens it: the height at that hour and the echoes collected by then.

## Colour

Text and numbers are `ink` on `paper`, `sun` for the numbers in the dark
theme; the charts are `tint` under a `blue` line. The
subscribe tile alone has a ground: `sun`, the form in the light scheme in
both themes, its button the body of a newsstand, `ink`, under an awning of
`red` and `paper` stripes and a roof of `ink`, the cat's own colour.

## News images

ADR 0031: a 16:9 frame, the image fitted inside it (`object-fit: contain`),
`tint` beside it where its shape differs, nothing drawn over it, its credit
after the line of sources. No drawn picture stands in for a missing one.
