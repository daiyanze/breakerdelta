# LandingNameplate

## Purpose

The landing page's nameplate (owner, 2026-12-28): the name set large and
centred, as a newspaper's, with the two mascots on its letters, and the
dateline under it. `apps/landing` puts it in the `<header>` before `<main>`
on the front page, and without mascots or dateline on the 404 page, whose
own picture holds the mascots. Server-rendered, not an island. The site's
own masthead is `Masthead`.

## Design

- `design/landing/README.md`, "The newspaper front page": the owner chose
  the newspaper front page on 2026-12-28 and approved the nameplate on a
  prototype the same day: Breaker standing on the first "e" of "Breaker",
  Delta asleep on the "D" of "Delta", small, touching the letter, its paws
  on the serif at the D's top left. The boards
  (`design/landing/LandingEn.dc.html` and its siblings) draw the compact
  masthead this replaces.
- The round mark is the masthead's own drawing (`MastheadMark`), coloured
  by `Masthead.css`. The mascots are `Mascot` `breaker` `standing` and
  `delta` `napping`, board 33's poses, in the mascots' own colours in both themes
  (owner, 2026-12-28: a lighter cat at night was too pale).
- `LANDING_NAMEPLATE` (`--landing-nameplate-*`) in
  `src/tokens/supplement.ts`: the name's clamp (40px, 10.5vw, 132px), its
  line and tracking, the mark's size, the room above the name for the gull,
  and each mascot's width and place in the name's em, measured on
  `display` at the masthead's weight.
- The dateline has a double rule over it, the one rule on the page (the
  owner's choice with this design; the site-wide rule of 2026-12-13 against
  rules between sections stands everywhere else). Its three parts are the
  edition's line, the tear-off calendar (the site's `DateStrip` calendar)
  with the date, and a note; on phones only the calendar and the date.
- Nothing moves.

## Props

Finished strings in the page's language.

- `home`: the front page's address in the page's language.
- `name`: the link's accessible name, "Breaker Delta". The letters
  themselves are fixed: the mascots stand on two of them.
- `mascots`: false leaves the mascots off (the 404 page). Default true.
- `dateline`: `edition`, `month` and `day` for the calendar, `date` and
  `dateTime`, `note`. Absent on a page with no dateline.
- `children`: the tools above the name: `LanguageMenu` and `ThemeSwitch`.

## States

- `default`: English, with the mascots and the dateline.
- `plain`: the 404 page's: the name alone.
- `zh`, `ja`: each language's dateline.

## Do not

- Use it on the site (`apps/web`): its masthead is `Masthead`.
- Put other poses on the name, or move the mascots to other letters.
- Add section links: the front page's index names where to go.
