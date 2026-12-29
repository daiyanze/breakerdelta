# LandingNameplate

## Purpose

The newspaper nameplate (owner, 2026-12-28): the name set large and
centred, as a newspaper's, with the two mascots on its letters, and the
dateline under it. `apps/landing` puts it in the `<header>` before `<main>`
on the front page, and without mascots or dateline on the 404 page, whose
own picture holds the mascots. The site (`apps/web`) opens every public
page with it too (owner, 2026-12-28: the site's pages are set as a
newspaper), with the edition as the dateline and the row of sections under
it; it keeps the name it had on the landing page. Server-rendered, not an
island.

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
  edition's line, the tear-off calendar
  with the date, and a note; on phones only the calendar and the date.
- The row of sections (the site's): `small`, bold, centred, wrapping on
  phones, a `rule-thin` line over and under it (the owner chose thin lines
  for the newspaper pages on 2026-12-28); the current section has the
  `red` line of `Masthead`. With no dateline the double rule is the row's.
- Nothing moves.

## Props

Finished strings in the page's language.

- `home`: the front page's address in the page's language.
- `name`: the name and the link's accessible name. "Breaker Delta" is set
  in the fixed letters the mascots stand on; any other (an instance's
  `siteName`) is set plain, with none, and may wrap.
- `heading`: the name is the page's `<h1>` (the site's front page).
- `nav`: `label` and `links` (`href`, `label`, `current`), the site's
  sections. Absent on the landing page.
- `mascots`: false leaves the mascots off (the 404 page). Default true.
- `dateline`: `edition`, `month` and `day` for the calendar, `date` and
  `dateTime`, `note`. Absent on a page with no dateline.
  Its `pager` (`previous`, `next`: a `label` and an optional `href`) puts
  the steps to the editions beside this one after the note, on a page that
  is an edition; a step with no `href` is shown faint and is not a link.
  Its `picker` (`label`, `items`: a `label`, an `href`, `current`) is the
  day's editions as a menu after the date, closed until asked for; the
  dateline is then a `<div>`, which may hold it.
- `children`: the tools above the name: `LanguageMenu` and `ThemeSwitch`.

## States

- `default`: English, with the mascots and the dateline.
- `plain`: the 404 page's: the name alone.
- `site`: the site's front page: the name as the heading, the edition's
  dateline, the sections with the current one marked.
- `own`: an instance's own long name, and the sections with no dateline.
- `zh`, `ja`: each language's dateline.

## Do not

- Put other poses on the name, or move the mascots to other letters.
- Add section links on the landing page: its index names where to go.
