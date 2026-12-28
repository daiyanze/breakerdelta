# Footer

## Purpose

The footer every public page ends with (#111). Its words come first, on
the page's own ground: the site's name with one line about it and the
subscribe form, beside them the links in titled columns by subject (owner,
2026-12-19), then the short notes. Its picture comes last, as the last
thing on the page (owner, 2026-12-28): Delta and Breaker sit on a reef
beside the lighthouse, their backs to us, and look at the sea. Used by
every public page of the site and by the landing page. Not an island: the
motion is CSS only.

## Design

- No board draws this footer. The owner asked for the words on top and a
  new picture at the bottom (2026-12-28: "把 footer 的文字提上面，然后底部
  追加插画"; the sea scene of 2026-12-13 "并不太适合放在最下面"), chose
  the shore from three mockups ("我很喜欢 C 这个概念，在海岸边看海"), and
  asked for a reef as a lighthouse's shore has, for swells seen from afar,
  and for the two mascots to sit on the rock with no gap under them.
- The words: the name in the display face (`headline-2`'s size, the
  masthead's weight) with one line in `ink-2`; the form with its heading
  line one step smaller (`clip-headline`); each column's title in the
  `label` type and `ink-2`, so it reads as a title and not one more link,
  and its links in `ink`, each at least `control-min-height` tall. Two
  columns to a row on phones; from the two-column breakpoint the name and
  the form beside the columns (`FOOTER_SCENE.leadShare`, `navShare`). The
  notes in `small` and `ink-2`.
- `design/boards/Consent2.dc.html` (board 48), "In the footer, after an
  answer": a link that belongs to no column (the cookie choice, #155)
  comes after the notes, underlined so it reads as a link among them and
  at least `control-min-height` tall; on a phone on the line after the
  notes (#518).
- The picture: open sky on the page's ground (no sky colour of its own),
  a level horizon, and the sea in five swells over a pale far water. Each
  nearer swell starts lower, is wider and taller and deeper in colour, and
  its crests are longer: that is the distance. A small sailboat (board
  01's drawing) is far out, at the horizon. In front, the reef: `solid`
  rocks with lighter faces and lines between them, loose rocks with foam,
  a flat ledge where Delta and Breaker sit (`Mascot`'s `behind` drawings;
  Delta painted `solid`, a silhouette like the rock) and a crown where the
  lighthouse stands. In the dark theme the two are asleep on the ledge
  instead (owner, 2026-12-28): Delta `curled-up`, Breaker roosting with its
  eye shut and three z's over its head (the footer's own drawing from the
  gull's side view). Both pairs are in the picture, each under a mask
  filled in one theme only. The lighthouse is the landing page's design
  (`LandingHero/scene.tsx`), seen level, with no hut (owner, 2026-12-13).
  The reef's box is a fixed size, in the middle of the window from the
  two-column breakpoint; on phones it is smaller and runs past the right
  edge, so the ledge and the lighthouse fill the window.
- Day and night (owner, 2026-12-13: the two themes look different): the
  light theme draws a cloud and no beam (owner, 2026-12-21: a lighthouse's
  light is not seen by day); the dark theme the moon and stars, the moon's
  light on the water, the lit lamp and its two `sun` beams, the long one
  slanting down onto the sea so it never lies over the words.
- No rule above the footer or inside it (owner, 2026-12-13); the "Sister
  beats" tiles keep theirs, as their board draws them.
- `design/system/README.md`: "图和动效清单" (页尾: the beam 7 seconds
  there and back). The swells drift toward the lighthouse, the far ones
  slowly and the near ones quicker; the sailboat bobs; both beams turn
  about the lamp by the same small angle (owner, 2026-12-18).
- Tokens: `headline-2`, `clip-headline`, `label`, `small`, `space-*`,
  `content`; colours `ink`, `ink-2`, `paper`, `sky`, `blue`, `sun`,
  `solid`, `red`.
- From `src/tokens/supplement.ts`: the phone gutter (`--page-gutter`),
  `TWO_COLUMNS_FROM`, `FOOTER` as `--footer-*` (the beam's and the boat's
  timings and angles and the links' weight, from boards 01 and 02) and
  `FOOTER_SCENE` as `--footer-scene-*` (every size, place and swell timing
  in the picture: the agent's values, for the owner to accept). The
  drawing's own units are `SHORE` and `SEA` in `Footer.tsx`; a test holds
  them and the supplement together.
- The pointer's target (#141): a link after the notes keeps its look and
  takes a hit area at least `control-min-height` each way, an `::after`
  inset by `--control-hit-inset` (`CONTROL.hitInset`).

## Props

- `subscribe`: `SubscribeForm`'s props but the field's id, which is the
  footer's own: the form's `action`, its heading line `label`, the field's
  `placeholder`, the `button`, `sending` and `invalid` texts, and the
  server's `answer` with the typed `value` (#145). Left out, no form: the
  site hides it when it sends no email (#81).
- `anchor`: an id for the block that holds the form, so the masthead's
  subscribe link can jump to it. A page has one footer; the catalog, which
  shows several, leaves it out.
- `navLabel`: the links' landmark name ("Footer").
- `brand`: the site's `name` and one `line` about it, before the columns;
  left out, the columns take the whole row.
- `columns`: each a `title` and its `links` (`href`, `label` and an
  optional `rel`, such as `me` on the project's own account elsewhere). A
  column with no link is left out. Each list is named by its title.
- `art`: the illustration's accessible name.
- `notes`: the lines under the columns; the first sits at the start, the
  rest at the end.
- `barLinks`: links after the notes that belong to no column, each `href`
  and `label` (the cookie choice, #155); left out, none. In the notes'
  `ink-2`.
- `beats`: the "Sister beats" list (`design/landing/BeatSite.dc.html`,
  ADR 0026 section 11, #491), above the footer's own words inside the page
  width: the
  `title` in the section style, then each of `links` (the other beats,
  never this site's) and `all` ("All beats") as a column under a
  `rule-heavy` rule, its `name` a link in the display face at the beat
  tile's name size, its `line` in `ink-2` under it. Three columns from the
  two-column breakpoint, as on the board; one on phones. Left out, nothing
  is drawn. The heading's id is the footer's own, like the field's.

All text is finished text in the page's language.

## States

- `default`: the form, the name, four columns, two notes.
- `no-form`: the site sends no email, so no form.
- `bar-link`: the cookie choice after the notes.
- `bare`: no name, and a column with no link, which is left out.
- `long`: a long heading line, button, link and two long notes, so the
  wrapping is in the shot.
- `zh`, `ja`: each language's own text.
- `beats`, `beatsOne`, `beatsZh`, `beatsJa`: "Sister beats" with two beats
  and "All beats", with one beat and no directory (and no form), and in
  Chinese and Japanese.

The form's answers (sending, sent, wrong format, already subscribed, could
not save) are `SubscribeForm`'s states (#145).

## Do not

- Put the form in a page without a delivery method set up.
- Animate it from script, or keep it moving under reduced motion.
- Move the lighthouse or the lamp in the drawing without `FOOTER_SCENE`'s
  `lampX` and `lampY`: both beams turn about that point (`Footer.css`).
- Leave a gap under a mascot: each sinks a little into the ledge.
- Give a swell a period that does not divide `SEA.drift`: it would jump
  when it starts again.
- Put the words on a ground of their own, or a rule above them.
