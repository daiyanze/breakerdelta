# 0046 The UI moves to dicra, with a newspaper theme

Date: 2026-12-28. Status: accepted by the owner, 2026-12-28. Replaces, in
0015, "No third-party component library is used", and in 0020, the choice of
Preact as the site's renderer, step by step as below.

## Who decided what

| Value | Decided by |
| --- | --- |
| The site and the desk move to dicra (github.com/daiyanze/dicra), and today's design becomes a dicra theme, "报纸" (newspaper) | owner, 2026-12-28 |
| "Preact, no third-party component library" is given up for it | owner, 2026-12-28 |
| The migration starts after the newspaper pages; the data page is made last, with dicra's components | owner, 2026-12-28 |
| The order of the steps, the vendored package and everything else below | agent's proposal |

## Decision

1. **Data page first, on Preact.** It uses `dicra/preact`: dicra's table,
   filter fields and charts as Preact components. Only
   `packages/ui/src/patterns` may import `dicra/preact` and `dicra/filters`.
2. **Then the renderer.** `@bd/ui` is shared by the site, the desk, the
   landing page and the docs site, so all four change from Preact to dicra's
   JSX together. Their looks do not change. The islands are written again.
   Until then Preact stays, and 0020 stands for all it says of layers,
   islands, the one `renderDocument` and escaping.
3. **Then the desk** takes dicra's forms, tabs, lists and dialogs.

The emails stay React Email.

- **What the theme holds.** A dicra theme is values only: colours, typefaces,
  lines, corners, sizes. Its file is in dicra; a test here compares its
  paper, ink and blue with the design tokens. The nameplate, the columns, the
  front page's layout and the mascots stay components of `@bd/ui`.
- **The stylesheet.** `@bd/ui/styles` joins dicra's shapes and the theme into
  `/client/dicra.css`, one cascade layer under this package's components. Only
  a page with `<Document dicra>` links it.
- **The package.** dicra is not on npm yet, so its built package is in
  `vendor/`. Once it is published, the version from npm takes its place.

## Consequences

- dicra is the owner's own framework and has no dependencies. What it lacks is
  added there, not worked around here.
- No other component library is allowed by this record.

## Amendment, 2026-12-29 (agent's proposal)

Steps 1 and 2 are done (#805, #810). In step 3 the desk's scans and recent
sends are dicra tables, and its source groups have a dicra search field
(#811). The desk's forms and tabs keep their own markup, rendered by dicra:

- A desk form posts to the server and works before, or without, the page's
  script. dicra's `<Form>` sends only by script, to an address that answers
  JSON, so using it would need a second address for every save.
- The tabs are links to the desk with that tab open, for the same reason.

The desk asks before a delete in a second step drawn by the server, so it
needs no dialog.

## Amendment, 2026-12-29: dicranum, from npm (owner's request)

dicra is now called dicranum. "dicra" above means it. The file keeps its name,
so links to this record still work.

| Value | Decided by |
| --- | --- |
| The whole design moves to dicranum. Where today's design and dicranum's newspaper theme differ, today's design wins and the theme is corrected | owner, 2026-12-29 |
| How the controls and the stylesheet are arranged, below | agent's proposal |

- **The package.** It is an exact version from npm, first 0.2.0 (#836), now
  0.2.1 (#843). `vendor/` is gone.
- **The controls.** Buttons, filter tabs, desk tabs and form fields are
  dicranum's on every page (#843). `Button`, `Filters` and `SearchEntry` of
  `@bd/ui` are deleted. This replaces, in the amendment above, "The desk's
  forms and tabs keep their own markup": they take dicranum's look, but a desk
  form still posts to the server and a desk tab is still a link, so both work
  without script.
- **The stylesheet.** Every page has `data-ui="newspaper"` and links
  `/client/dicranum.css`. `packages/ui/src/styles/dicranum.ts` joins the theme
  to the design tokens. A difference from our design is corrected in
  dicranum's theme, not overridden here.
