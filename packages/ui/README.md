# @bd/ui

The UI package of ADR 0020: everything the site, the desk, the emails and
the share cards are made from. `apps/web` holds routes, pages and strings,
and no component of its own. Nothing here imports an app.

## Layers and areas

Each layer imports only the layers before it. `scripts/check-deps.ts`
enforces it, by package name and by relative path, for code and for data
files (`.json`, `.css`) alike: a file in a folder the table does not list is
reported. `tokens` imports its own `.ts` files and `tokens.json`, and no
other data file, not even one in `src/tokens`.

| Folder (`src/`) | Holds | May import |
| --- | --- | --- |
| `tokens` | values and CSS variables from `design/system/tokens.json`, the font faces | `design/system/tokens.json` |
| `runtime` | `Document`, `renderDocument`, `island`, `states`, the loader | `tokens`, `dicranum`, `dicranum/jsx-runtime`, `dicranum/server`, `dicranum/hydrate` |
| `primitives` | CopyLink, Notice, ThemeSwitch: small parts dicranum has none of | the two above, `dicranum`, `dicranum/jsx-runtime`, `dicranum/filters` |
| `patterns` | Band, Masthead, Newsstand and the other Tide Paper parts | the three above, `dicranum` as in `primitives`, `@bd/contracts` types |
| `styles` | `uiCss()`: the whole stylesheet as text | `tokens`, the components' `.css` |
| `catalog` | every component's states, for `/_catalog` | the layers, `dicranum` as in `primitives` |
| `build` | `buildClient()`: the client files, bundled with Bun | everything above, `bun`, `node:` |

`tokens` (#269), `styles` and `build` (#270), `runtime` and `patterns`
(#271) and `primitives` (#272) exist today; `catalog` (#258)
lists every component of `primitives` and `patterns`. Buttons, tabs, fields,
tables and charts are dicranum's own (`import { Button } from "dicranum"`),
in its newspaper theme, which `styles/dicranum.ts` joins to the tokens; no
component here draws a control dicranum has. A file directly under `src/` is
under no rule and fails `check-deps`.

## `@bd/ui/runtime` and `@bd/ui/patterns`

- Components are dicranum's JSX (ADR 0046), rendered on the server: a component runs once,
  attributes have their HTML names (`class`, `for`, `tabindex`), and in an island what changes is a
  signal or a function that reads one. Every `.tsx` file starts
  with `/** @jsxImportSource dicranum */` on its first line
  (`scripts/jsx-pragma.test.ts` fails otherwise): Bun reads JSX settings
  from the working directory's tsconfig, not the file's. This package's
  `tsconfig.json` extends the base (`jsx: react-jsx`); wrangler's bundler
  reads a file of that name.
- `Document` is the whole page: `<html lang>`, the constant theme script
  (`THEME_SCRIPT`: applies the theme stored under `THEME_KEY` before first
  paint), the font preloads, the
  stylesheet at `CLIENT.css`, the loader at `CLIENT.loader` as a module,
  the page's own `head`, its structured data `data` as JSON-LD, then its
  children. The theme script and the JSON-LD are the only two texts
  written as code (ADR 0020, section 2, amended for #71): the
  JSON-LD's text is written only by `jsonLd`, which escapes `<`, `>`, `&`,
  U+2028 and U+2029, so page data cannot close the script. `renderDocument` turns it into
  HTML with its doctype. It is the only place HTML text is made, so
  escaping is the renderer's: a page passes plain strings.
- Islands (ADR 0020, section 2): a component that runs in the browser
  lives in `<Name>.island.tsx` and default-exports
  `island("<Name>", Component)`; the name is the file name and the URL
  `/client/<Name>.island.js` (`build/build.test.ts` checks both). On the
  server it renders `<bd-island name props>` around the component, the
  props as JSON in an attribute. Props must be JSON all the way down
  (`Jsonable`): a function, a `Date`, a `Map`, `children` or `unknown` is
  a compile error (`patterns/island-props.test.ts`). An island imports
  `runtime/island.ts` and `runtime/theme.ts` directly, never the runtime's
  index, so the renderer stays out of its bundle.
- The loader (`runtime/loader.ts`, `/client/loader.js`) defines
  `<bd-island>`. It imports nothing up front: dicranum and an island's
  module come by dynamic import, so a page without an island loads the
  loader alone.
- Drop-down menus (`runtime/menu.ts`, #112): a `<details>` with
  `MENU_ATTRIBUTE` (`data-menu`) opens without JavaScript; the loader,
  which every page links, closes every open one on Esc (the focus goes back
  to the button of the one that held it) and one a click lands outside.
  `menu.ts` is bundled into the loader, so no island may import it.
- The focus ring (`styles/base.css`, #112): one `:focus-visible` outline
  for every control, `--focus-width` of `blue`, `--focus-offset` clear of
  its edge. A component does not style its own.
- The pointer's target (#141): at least `control-min-height` each way. A
  link drawn smaller keeps its look and takes a hit area: `position:
  relative` and an `::after` inset by `--control-hit-inset`
  (`CONTROL.hitInset`). A form control with no component of its own (the
  desk's plain pages) is at least `control-min-height` tall
  (`styles/base.css`).
- `states(Component, { name: props })` lists a component's states for the
  catalog; the props are checked against the component's.
- What each component is, its props, classes and rules: the `SPEC.md` in
  its folder.
- No control is shorter than `--control-min-height`: `controlHeights`
  (`styles/checks.ts`) reads the sheet for every link, button and menu
  button class the catalog renders (`apps/web/src/local/controls.test.tsx`).


## `@bd/ui/styles` and `@bd/ui/build`

- CSS is plain `.css` files, each written inside its cascade layer
  (`@layer base { … }`), with native nesting. Layers, first to last:
  `tokens, base, primitives, patterns`. Page defaults are
  `styles/base.css`; a component's styles are `Name.css` in its folder.
- `uiCss()` imports each file as text and joins them in layer order, after
  the font faces and `tokensCss()`. A new `.css` file goes into
  `CSS_FILES` in `styles/index.ts`; `styles.test.ts` fails until it does.
- Themed colours are one `light-dark()` variable each; the shadows keep
  three blocks. `<html data-theme="light|dark">` overrides the system.
- A value goes through a variable from the tokens layer, never a literal:
  `scripts/check-colors.ts` reports a colour literal anywhere under `src`
  outside `tokens`, and `scripts/check-ui.ts` a `px` or `rem` length or a
  font name (#259). The one literal allowed is the two-column breakpoint in
  a media query (`TWO_COLUMNS_FROM`).
- `styles/checks.ts` holds the design rules the tests run on the sheet:
  tabular figures, no type under 13px, fonts preloaded and never swapped
  late, the band's columns.
- `buildClient()` returns the files served under `/client/`: `ui.css`,
  `fonts-zh.css` and `fonts-ja.css` (the Noto Serif faces only Chinese and
  Japanese pages link, #147, #376), `loader.js`, one `<Name>.island.js` per island and the shared
  `chunk-<hash>.js` files (dicranum), bundled with `Bun.build` from
  the package folder (`packages/ui`), so the names do not depend on the working directory.
  `scripts/write-client.ts <dir>/client` writes them: `build:local` embeds
  `dist/client` in the executable, and wrangler's build command writes
  `apps/web/public/client` (git-ignored). Run from source, the local site
  builds them in memory at start.

## `@bd/ui/tokens`

No JSX, no DOM and no runtime API: `tsconfig.tokens.json` has no DOM lib and
no Bun or Cloudflare types, so emails and share cards can import it.

- `tokens.gen.ts` is generated from `design/system/tokens.json`: the names as
  literal-union types, and the values. Do not edit it. After the design
  export changes, run `bun run --filter @bd/ui tokens` and commit the result;
  `scripts/generate-tokens.test.ts` fails while the two differ.
- `supplement.ts` holds the values the design states only in prose or not at
  all (the phone gutter and section size, the control height, outline and
  padding, the focus ring, the icon size and stroke, the theme switch's
  icon size, the source tile's sizes, the echo stack's and the headlines'
  sizes, the footer's timings, angles, beam opacity and link weight, the
  index's values and phone row count, the tide table's height, surface and
  dot, the masthead's sizes and motion, the two-column breakpoint, the ebb
  notice's ripple rule and cycle, the classifieds' values, the page
  header's sizes and columns, the topic header's sizes, the life of a
  wave's sizes and motion, the summary's sizes and drop cap, the clippings'
  shadow offsets, turns, column, sample tile and screen, the related waves'
  column, the empty state's measure, the search page's sizes, the illustration line width, the subscribe form's answers, the
  mail answer page's sizes, the mascots' white, pink and
  widths, the track record's
  and its ledger's sizes and the rows it shows first, a change row's tag
  and columns, the Echoes page's
  rows' sizes and how many boxes and rows it shows first, the small paper's and
  the newsstand's sizes and its most papers, the newsstand cat's size,
  roof line, motion and times, the Earlier pile's and the
  drawer's sizes, motion and columns, the sources pages' bar, columns and figures, the CJK weight in
  place of italic and heading line, the share cards' sizes, and the Chinese and Japanese pages'
  body, headline sizes, weights and lines and the size of the site's name
  beside the wordmark, #147), each with the text it comes from. No
  other file holds a design value. All but the breakpoint, the index's and
  the ledger's row counts, the Echoes page's counts, the newsstand's papers, the cat's roof line, the
  clippings' screen, the ripple's numbers and the share cards' (`SHARE_CARD`
  and `SITE_CARD`, pixels of an image the pipeline draws, #129 and #154) are
  also CSS variables:
  `--phone-*`, `--control-*`, `--focus-*`, `--icon-*`, `--source-tile-*`,
  `--echo-stack-*`, `--headline-*`, `--footer-*`,
  `--tide-*`, `--topic-*`, `--summary-*`,
  `--masthead-*`, `--mascot-*`,
  `--page-hero-*`, `--change-row-*`, `--clippings-*`,
  `--search-*`, `--empty-state-*`, `--sources-*`, `--subscribe-*`, `--mail-answer-*`, `--ripple-cycle`, `--illustration-stroke`, `--cjk-*`.
- `contrast.test.ts` computes the WCAG 2.2 contrast of every text and
  background pair the design uses, in both themes: 4.5:1 for text, 3:1 for
  a control's outline. A new colour token fails it until it is placed.
- `fonts.ts` lists the self-hosted font files (in `apps/web/public/fonts`),
  and the Chinese and Japanese pages' families and faces (#147): the Noto
  Serif slices in `cjk-fonts.gen.ts`, written with the files in
  `apps/web/public/fonts/noto` by `scripts/build-site-cjk-fonts.ts`. The
  English stacks with Noto Serif second in `display` and the system's own
  CJK sans second in `body` (#376) are set on
  `:root:lang(zh|ja)` by `tokensCss()`; the page's other CJK rules are in
  `styles/base.css`.
- `index.ts` exports `colorOf`, `size`, `typeStyle`, `tokensCss`,
  `typeClassesCss`, `FONT_FILES`, `fontFaceCss`, `CJK_FONT_FILES`,
  `CJK_LANGUAGES`, `isCjk`, `cjkFamilies` and `cjkFontFaceCss`.

## `@bd/ui/catalog`

- `CATALOG` lists every component with its states, from each folder's
  `<Name>.states.tsx`, primitives first. `catalog.test.tsx` finds the
  component folders under `primitives` and `patterns` and fails on a folder
  without a states file, a states file missing from the list, or a listed
  folder that is gone; it also renders every state on the server.
- A state is a set of props. Hover and focus are not states. A component
  whose layout depends on its text has a long-text state and a state per
  language with its own sample text (`Band`: `long`, `zh`, `ja`).
- Only the local site adapter imports it (`check-deps` keeps it out of
  `apps/web/src/cloudflare` and `src/core`): `/_catalog` in
  `apps/web/src/local/catalog.tsx` shows every state, one theme and one
  language per page. `bun run ui:screens` (`apps/web/scripts/screens.ts`)
  puts every state of a component on one page (a sheet; each state's own
  page is `&shot=`), at 1440 and 390 wide, in both themes, at rest, hovered
  and focused, in English, and in every language for a component listed in
  `LANGUAGE_DEPENDENT` (`apps/web/scripts/sheets.ts`). Every component is in
  that list or in `LANGUAGE_FREE`, and `sheets.test.ts` fails on one in
  neither: a new component goes in `LANGUAGE_DEPENDENT` unless it looks the
  same in every language (no text and no `:lang()` rule).
  `--languages`, run nightly, fails when a `LANGUAGE_FREE` component differs
  between languages, and reports (as a warning) a `LANGUAGE_DEPENDENT` one
  that never does. Hover and focus are forced on the
  first control of every state at once, so they show CSS, not what pointer
  events do; an island's behaviour is for its tests.
- The pictures are compared with another commit's, taken on the same machine:
  none is committed. Each state is cut out with 48px above and below it, so
  focus rings, outlines and shadows are in it, and compared pixel by pixel.
  A change within 8 in every channel is noise.

## Where a new thing goes

- **A token** goes into the design export (`design/system/tokens.json`),
  then the generator. A value the export does not carry yet goes into
  `supplement.ts` with its source.
- **A component** gets one folder in `primitives` or `patterns`: `Name.tsx`
  or `Name.island.tsx`, `Name.css`, `Name.states.tsx`, `SPEC.md`, and an
  entry in `CATALOG` (`catalog/index.ts`).
  `SPEC.md` follows the template in `packages/ui/SPEC.md`;
  `scripts/check-ui.ts` fails on a folder without the states file or the
  spec, and on a page in `apps/*` that styles itself (#259).
