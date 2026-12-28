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
