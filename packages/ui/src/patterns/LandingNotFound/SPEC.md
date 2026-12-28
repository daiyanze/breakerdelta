# LandingNotFound

## Purpose

What a reader sees at an address the landing page does not have (owner,
2026-12-28): a large "404" with the two mascots in it, one sentence as the
page's heading, a line on why there is nothing here, and two ways out.
`apps/landing` serves it with status 404 for every unknown path, in the
path's language, under its masthead. Server-rendered, not an island. The
site's own 404 is `NotFound` (the lifebuoy).

## Design

- `design/landing/README.md`, "The 404 page": the owner asked for a 404
  page with both mascots and approved this picture on 2026-12-28. The
  boards (`design/landing/LandingEn.dc.html` and its siblings) draw no 404
  page.
- The picture is the number itself: two fours in `display` at the
  masthead's weight, the zero replaced by `Mascot` `delta` `curled-up`
  (a round sleeping cat reads as the zero), and `breaker` `calling` on the
  top of the last four. Neither mascot is drawn again for this page: the
  poses are board 33's, coloured by `Mascot.css`, so they follow the theme.
- `LANDING_NOT_FOUND` (`--landing-not-found-*`) in
  `src/tokens/supplement.ts`: the number's clamp (140px, 24vw, 280px), its
  line, tracking and the gap between its three parts, the room above it for
  the gull, the cat's width and how far it sits under the baseline, the
  gull's width and place on the four, and the text's measure (31em). The
  mascots' sizes are in the number's em, so the picture scales as one.
- Everything is centred in one column, on desktop and on phones. The
  heading is `headline-2` (46px; `--phone-section-size` on phones), with
  the CJK headline weight and title line on a Chinese or Japanese page.
  The text is `body` in `ink-2`.
- Two buttons, as the approved picture shows: the front page is the
  `solid` `Button`, the beat the outlined one. `NotFound` and the
  `EmptyState` README allow one button; this page is the owner's exception.
- Nothing moves.

## Props

Finished strings in the page's language.

- `title`: the heading, the page's `h1`.
- `text`: why there is nothing at this address.
- `home`: the first way out (`href`, `text`): the landing page's front page.
- `beat`: the second (`href`, `text`): the first live beat's front page.
- `art`: the picture's accessible name, the number and what the mascots do.

## States

- `default`: the English text.
- `long`: a heading and a text with a word wider than a phone, and long
  labels: words break, the buttons wrap, nothing scrolls sideways.
- `zh`, `ja`: each language's own text and heading weight.

## Do not

- Use it on the site (`apps/web`): its 404 is `NotFound`.
- Add a third way out.
- Pass other poses or put the mascots elsewhere: the cat is the zero and
  the gull stands on the last four.
