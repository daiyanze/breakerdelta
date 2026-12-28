# LandingFront

## Purpose

The landing page's front page (owner, 2026-12-28): everything between the
nameplate and the footer, set as one newspaper front page about the
product. A visitor reads what Breaker Delta does in the banner and the
article, sees one real wave and today's news from the first live beat,
can subscribe on the coupon, and finds the read API, the MCP address,
running their own and every beat in the notices and the index.
Server-rendered; the coupon's form (`SubscribeForm`) and the notices' copy
buttons (`CopyLink`) are islands.

## Design

- `design/landing/README.md`, "The newspaper front page": the owner chose
  this design from three prototypes on 2026-12-28. The boards
  (`design/landing/LandingEn.dc.html` and its siblings) draw the page it
  replaces.
- One column of the page's width. The banner headline (the page's `h1`,
  `display` at the masthead's weight, clamp 40px, 7.5vw, 97px) and its
  deck are centred, with a short rule under the deck. Then three rows on a
  grid of six columns from 960px: the article (two columns) beside the
  picture of a wave (four); today's news (four) beside the coupon (two);
  the sea report (two) beside the notices (four); then the index, full
  width in two columns. On phones every part is one column, in that order.
- No rule between the parts (owner, 2026-12-13). The picture and the news
  stand on `tint`; the coupon has a dashed border, scissors and Breaker
  carrying a letter on its corner; the three notices are boxed as
  classified ads (thin, double, `tint`); a part's label is a word in
  `display` with a row of ticks after it; the index rows have dotted
  leaders from 960px.
- The picture is the beat's tallest wave: its headline, a round red stamp,
  its sources, echoes and height, and its heights over the last day as an
  area chart (`area` of `WavePeek`, in `blue`). It is real data from the
  beat's board, never a sample.
- The article opens with a large first letter, except in Japanese, where a
  kana set large reads as a mark. Chinese and Japanese paragraphs are
  justified.
- `LANDING_FRONT` (`--landing-front-*`) in `src/tokens/supplement.ts`: the
  banner's clamp and line, the deck's rule, the columns' gap, the chart's
  height on desktop and phones, the stamp's and the coupon gull's sizes,
  the sea report's figure clamp, the labels' tracking and ticks.
- Nothing moves on its own.

## Props

Finished strings in the page's language.

- `banner`: the `h1`'s parts; each stays on one line where it fits.
- `deck`: the paragraph under it.
- `article`: `title`, `paragraphs`, and `actions`: the main button (solid)
  and the second.
- `wave`: the picture: `label` (its accessible name), `kicker`, `headline`
  (`text`, `href`, `lang` when it is a source's own), `stamp`, `facts`,
  `trend` and `points` (the board's heights and how many make a full day),
  `caption`. Absent when the board did not answer or holds no wave.
- `news`: `title`, `lead` (with `summary` when the board has one), `more`,
  and `front`, the link to the beat's front page. Absent as `wave` is.
- `coupon`: `title`, `form` (a `SubscribeForm`, whose label is the
  coupon's line) or `text` with `feed` when no beat sends mail, and
  `fine`.
- `sea`: `title`, `figures` (two or three), `note`. Absent when the board
  did not answer.
- `notices`: `title`, three `items` (`title`, `text`, `code`,
  `codeLabel`), and the copy button's three texts.
- `index`: `title` and `rows` (`link`, `note`, `live` for a live beat).

## States

- `default`: English, with the board.
- `noBoard`: no picture, news or sea report, and the feed in place of the
  form: the article, the coupon and the notices take the middle four
  columns.
- `long`: a banner, a headline and an index row longer than a phone is
  wide, and a wave three runs old (a narrower chart).
- `zh`, `ja`: each language's text, weights and justification.

## Do not

- Pass sample figures or headlines: with no board, leave the parts out.
- Draw a rule between parts, or put the parts in cards of one size.
- Use it on the site (`apps/web`).
