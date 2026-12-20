# Mosaic

## Purpose

The latest front page's first screen: the edition's eleven tallest waves as
tiles on one grid, the lead the largest, the lead and the six after it
with the wave's news image (ADR 0031), with the subscribe form as the
last tile (the way to the whole ranking on a site with no email), and the rest of the
waves as a list underneath. Used by the front page (`apps/web`). Not an
island itself; the form (`SubscribeForm`) inside it is.

## Design

- `design/system/components/Mosaic/README.md`: the design the owner chose
  on 2026-12-19 ("B2"). Not on the boards.
- `design/system/components/Mascot/README.md` for Delta (`napping`, on the
  last tile). Breaker is not on the mosaic since 2026-12-20; the footer has it.
- Tokens: `MOSAIC` in `src/tokens/supplement.ts` (`--mosaic-*`): the row,
  the gap, the type sizes, the lines a summary is cut to, the two tones. Grounds are
  `tint`, `sun` and `paper` mixed with `red` or `ink`; numbers are the
  wave number's weight in the display face. The list's number column and
  title weight are the index's (`--index-*`).

## Props

- `name`: the section's name, read out; finished text.
- `lead`: the tallest wave: `href`, `title` with its own `lang`, `height`,
  `tone`, `delta`, `meta`, and `flag`, `kicker` and `heightLabel` (what
  the number is and how it moved, one finished line beside the number,
  on a block of `sun` at the tile's foot).
- `stories`: the waves after it by rank, at most ten are drawn: the first
  six wide (with `meta`), the rest single. `summary` (`text` and its own
  `lang`) is shown under the headline of the lead and of a wide tile, cut
  to a few lines; a single tile has no room for it. `tone` is `new`, `fading` or
  `up`; `delta` may be empty.
- `image` on the lead or a story: the wave's news image (`src`, `width`,
  `height`, and `credit` with finished `text` and the `href` of the echo
  it came from); left out when the wave has none. The lead draws it at
  its left, a wide tile above its words, whole in a 16:9 frame and never
  cropped; the credit is a link after the line of sources. A single tile
  draws none. A wide tile with none has a larger headline.
- `subscribe`: `SubscribeForm`'s props without `art`, drawn in the last
  tile on `sun` (owner, 2026-12-20: it stood in a column beside the lead
  before; the two tiles beside the lead now reach the edge). Its button
  is a small newsstand (owner, 2026-12-20): a roof and a striped awning
  over it, a ground line under it, and on the roof `NewsstandCat`, which
  wakes at a click and jumps behind the stand at a double click. The
  drawings stand beside the form, not in it, on one grid with its parts
  (`MOSAIC.stand…`); a click on the cat submits nothing. Left out when
  the site sends no email.
- `all`: `href` and `text`, the last tile when there is no form, whose
  words are the link to every wave; with a form the page passes the link
  as `more.all` (owner, 2026-12-20: it replaced the earlier editions and the
  countdown); left out when there is nowhere to lead.
- `more`: `title`, `note`, `rows` and, when the list is cut, `all`; left
  out with no wave after the tiles. A row may carry `image`: when one of
  the first eight does, those eight are small tiles, four across, the
  image above the number and the title, and the rows after them are the
  list; with no image among them every row is in the list.

Every text is finished text in the page's language, rendered as text.

## States

- `default`: eleven waves with news images (one wide tile with none, one
  square image, one wider than the frame), the form, eleven more waves:
  eight small tiles (one with no image) and a list of three.
- `plain`: the same with no news image.
- `noMail`: no subscribe tile.
- `newLead`: the lead formed today.
- `few`: three waves, nothing after the tiles.
- `first`: one wave, no earlier edition.
- `sent`: after a post, the form's answer in its tile.
- `long`: long headlines; rows grow, nothing is cut.
- `zh`, `ja`: each language's own text.

## Do not

- Crop a news image, or put a filter, a tint or text over it.
- Draw a rule, a frame, a top bar or a shadow on a tile: a tile is its
  ground.
- Add a third tile that is not a wave, or a picture tile with no job.
- Put light text on a saturated ground.
- Use it with wave edges or tint strips around it: this page's sections
  are cream with straight edges.
