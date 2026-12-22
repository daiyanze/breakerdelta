# Mosaic

## Purpose

The front page's news: the lead wave, a grid of stories with the subscribe
form as its last tile, rows for the waves after them, and the link to every
wave. Used by the front page and an earlier edition's page (`apps/web`). Not
an island itself; the form (`SubscribeForm`) and the cat (`NewsstandCat`)
inside it are.

## Design

- `design/system/components/Mosaic/README.md` (owner, 2026-12-22). Not on
  the boards.
- Tokens: `MOSAIC` in `src/tokens/supplement.ts` (`--mosaic-*`).
- `area.ts`: the charts' geometry, on `WaveLife`'s curve.

## Props

- `name`: the section's name, read out; finished text.
- `lead`: a story with `heightLabel`, how its number moved, and, on an
  earlier edition's page, `kicker` over the headline.
- `title`: the heading over the stories.
- `stories`: `href`, `title` with its own `lang`, `height`, `trend` (oldest
  first), `meta` (one short line), and `summary` (one sentence) and `image`
  when there are any. All of them are drawn; the page passes
  `MOSAIC_STORIES`, one more with no form.
- `peek` of a story: its address in the site's API and its chart's name;
  `peek` of the block: the last run, the line for the echoes not named, the
  language and the time zone. Both go to `WavePeek`.
- `rows`: `href`, `title` and `height` of the waves after them.
- `points`: how many heights a whole day's trend has.
- `subscribe`: `SubscribeForm`'s props without `art`; left out when the site
  sends no email. The newsstand's drawings stand beside the form, not in it:
  a click on the cat submits nothing.
- `all`: the link under it all.

Every text is finished text in the page's language, rendered as text.

## States

- `default`: news images on the lead and three stories, one square, one
  wider than the frame.
- `plain`: no image.
- `noMail`: a sixth story where the form would be.
- `past`: an earlier edition's page.
- `few`: three waves. `first`: one wave.
- `sent`: after a post, the form's answer in its tile.
- `long`: long headlines; the grid grows, nothing is cut.
- `zh`, `ja`: each language's own text.

## Do not

- Crop a news image, or put a filter, a tint or text over it.
- Draw a picture for a wave that has none.
- Draw a rule, a frame, a ground or a shadow on a story.
- Give a story's chart a scale of its own.
