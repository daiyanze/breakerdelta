# Mosaic

The front page's first screen (owner, 2026-12-19, design "B2" of the front
page rework). Not on the boards: it replaces the three tiers of headlines
with the index and the newspaper box beside them on the latest front page.

## What the owner asked for

- A visitor knows the one headline to read the instant the page opens.
- Square cards on one grid, read left to right and top to bottom by rank;
  no card narrower than a sixth of the page.
- No line on a card's top, no rule between sections, no wave edges and no
  tint strips on this page: sections are cream, told apart by space.
- At most two tiles that are not waves, and each must be useful. Since
  2026-12-20 there is one: the subscribe form (the way to the whole
  ranking on a site that sends no email).
- Illustrations must make physical sense, and the mascots stay: on the
  subscribe tile the button is a small newsstand and Delta lies on its
  roof, flush on it with no gap (owner, 2026-12-20: "猫需要完全贴在报亭上，
  不能有缝隙"), and can be clicked and double-clicked as on the old
  newsstand; on the ranking tile Delta naps on a pile of papers. Breaker carried the letter
  on the subscribe tile while it stood beside the lead; the footer has it.

## The grid

Six columns from `THREE_COLUMNS_FROM`, rows of `MOSAIC.row`, `MOSAIC.gap`
between tiles:

| Row | Tiles |
| --- | --- |
| 1 | the lead (6 columns): its news image on the left half, its words on the right |
| 2 and 3 | ranks 2 to 7 (2 columns each, three across): the news image above the words |
| 4 | ranks 8 to 11 (1 column each, no image), the subscribe tile, or the ranking tile on a site with no email (2 columns) |

From `TWO_COLUMNS_FROM` to there: four columns, the wide tiles two across,
the last tile a row of its own. Below: one column, each image above its
words.

This is design "J" (owner, 2026-12-20). Until then the lead was three
columns by two rows with ranks 2 and 3 beside it, and no tile had an image.

## News images

The owner asked for the wave's image in the news item, taken from the
outside source and not kept by us (ADR 0031 already says so), and chose:
the lead left and right, every other story three across with the image
above the words, and the image always whole.

- The frame is 16:9. The image is fitted inside it (`object-fit: contain`),
  never cropped; where its shape differs, the frame's ground shows beside
  it: the tile's ground with `MOSAIC.frameTone` of `ink`.
- Nothing is drawn over the image. Its credit ("Image: host", a link to
  the echo it came from) follows the line of sources.
- A wave with no image is a tile of words: a wide tile's headline is
  `MOSAIC.plainTitle` and its summary runs to `MOSAIC.plainSummaryLines`
  lines; the lead keeps its words within `MOSAIC.leadMeasure`. No drawn
  picture stands in for a missing image here.

## Colour

A tile is its ground; text is always `ink` (or `ink-2`), so nothing is
light on a saturated colour:

- the lead: `tint`, its wave height in `on-sun` on a small block of `sun`
  at the tile's foot, beside what the number is. The accepted mockup
  printed it on a quarter of the sun in the tile's corner; the owner took
  that off on 2026-12-20, as it took room and ran under the headline;
- a wave formed today: `paper` with `MOSAIC.newTone` of `red`, its number
  and "New" in `red`;
- a wave going out: `paper` with `MOSAIC.fadingTone` of `ink`;
- every other wave: `tint`;
- the subscribe tile: `sun`, the form in the light scheme in both themes;
  its button is the body of a newsstand, `ink`, under an awning of `red`
  and `paper` stripes and a roof of `ink`, the cat's own colour, where
  Delta lies;
- the ranking tile: `tint`, its words the link to every wave, Delta
  napping on a pile of papers at its foot.

## Under the tiles

Since 2026-12-20 (design "L3"): on a site that shows news images, the
first eight waves after the tiles are small tiles, four across (two on a
phone), each with its image whole in the 16:9 frame above its wave height
and short title, on the ground of its state; the waves after them are the
list below. When none of the eight has an image, all are the list.

The waves the mosaic has no room for, from rank 11: a list in columns of
at least `MOSAIC.moreColumn`, each row the wave height, the short title
and the change, with a link to the whole ranking.

## Not built yet

Since 2026-12-20 the lead and the wide tiles show the wave's summary under
the headline (four lines on the lead, two on a wide tile), and every
headline is a size smaller to make room. The accepted mockup also shows a
category on every tile, and daily, weekly and monthly reports on the
second tile. The reports have their own block under the mosaic
(`Reports`); the second tile leads to the whole ranking (owner,
2026-12-20), where it offered the earlier editions and a countdown before.
