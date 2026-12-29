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
- `Band` (`patterns/Band`): a section with its name in the rail. Classes
  `.Band` and `.Band-rail`, `.Band-name`, `.Band-note`, `.Band-body`; the
  heading's id is `band-<id>`. With `aside` it is the front page's band
  (`data-variant="front"`, #120): the content left, the aside (`.Band-aside`,
  the index) in the right rail, the name read out but not shown.
  `highlight` puts the name on `sun` (`.Band-mark`); `link` ends the band
  with one link (`.Band-link`, the section `data-link`), under the note on
  desktop and after the content on phones (#123). `art` is the rail's one
  drawing (the rail `data-art`, `.Band-heading` around the name): under
  the name on desktop, at its right on phones (#130); with a
  `link` too, under the link on desktop (#124).
- `ChangeRow` and `ChangeRows` (`patterns`, boards 11 and 12, #134): one
  change of the Changes page, its kind's tag, the topic's title as the link
  to its page with a line of detail, and the time; and the page's list, a
  `Band` per run (its time and how many changes in the rail), then the
  button to earlier runs, or one sentence with no run. The seven tags, one
  per change type (`CHANGE_KINDS`), differ by fill and frame (solid, double,
  dashed) as well as colour. Finished text, no island. Values:
  `CHANGE_ROW` (`--change-row-*`). Classes `.ChangeRow` (`data-kind`),
  `-kind`, `-tag`, `-body`, `-main`, `-title`, `-detail`, `-time`; `.ChangeRows`,
  `-list`, `-item`, `-empty`, `-earlier`. `SPEC.md` in each folder.
- `DeskBar` (`patterns/DeskBar`, board 24, #139): the desk's dark top
  bar: name, "the desk", account, the in-page language switch (a
  drop-down whose buttons post the language), sign-out, back to the site.
  Values: `DESK` (`--desk-*`). Classes `.DeskBar` and `-bar`, `-wrap`,
  `-name`, `-sub`, `-signed`, `-language`, `-button`, `-icon`,
  `-languages`, `-pick`, `-out`, `-link`. `SPEC.md` in its folder.
- `DeskTabs` (`patterns/DeskTabs`, board 24, #139): the desk's row of
  tabs under a heavy rule, the open one `ink` with `paper` text, over one
  panel per tab (title, sentence, what the page passes), the others
  `hidden`. Each tab is a link to the desk with it open; the row is an
  island that switches in place (arrow keys, Home, End). Classes
  `.DeskTabs` and `-list`, `-tab`, `-panel`, `-head`, `-title`, `-note`.
  `SPEC.md` in its folder.
- `DeskTable` (`patterns/DeskTable`, an island, ADR 0046): a record table
  of the desk (scans, sends) on dicranum's `DataTable`, with a search field
  and one choice filter over it. The server writes the first page of rows, so
  it reads without script. The words come from the page. `SPEC.md` in its
  folder.
- `DeskFind` (`patterns/DeskFind`, an island): a search field over the
  desk's source groups. It hides the rows that do not match and never
  removes them, so the form still sends every group. `SPEC.md` in its
  folder.
- `DeskSetting` (`patterns/DeskSetting`, an island, board 24, #139): a
  settings row of the desk, the name and its sentences on the left, a
  select on the right; each option has its own help line, which follows
  the option picked before anything is saved. Holds no form. Classes
  `.DeskSetting` and `-text`, `-name`, `-note`, `-help`, `-select`.
  `SPEC.md` in its folder.
- `DeskSignIn` (`patterns/DeskSignIn`, board 45, #152): the desk's
  sign-in page under the desk's bar: Delta the cat sitting on the left
  (above the text on phones), "Open the desk", and what the method and
  its outcome call for: the password form (the field invalid after a
  wrong try, no field and the button disabled while paused), the identity
  and the button to the desk, or a refusal; failures in `red` with the
  warning icon, `role="alert"`. Values: `DESK_SIGN_IN`
  (`--desk-sign-in-*`). Classes `.DeskSignIn` and `-art`, `-body`,
  `-title`, `-intro`, `-message`, `-form`, `-label`,
  `-field`, `-alert`, `-icon`, `-note`. `SPEC.md` in its folder.
- `EchoStack` (`patterns/EchoStack`, boards 01 to 03, #114): the stack of
  sheets beside a wave-height number, an SVG of `echoStackLayers(height)`
  sheets (height ÷ 200 × 12, 3 to 15) that drop in on a CSS loop when
  motion is allowed. It takes the height and a finished `label` that names
  the number of sheets. Classes `.EchoStack`, `-sheet`, `-blue`, `-sky`,
  `-top`, `-base`.
- `EmptyState` (`patterns/EmptyState`, boards 17 to 19, #137): one paragraph
  where a page has nothing to show yet: an italic title (`section`), a
  sentence in `ink-2` and at most one button (the props take one action),
  under a thin rule, at most `--empty-state-measure` wide (`EMPTY_STATE`);
  the first run adds the sunrise of boards 17 and 18 (`sunrise`, its name).
  The front page's first run, a run with no wave and a stopped site; the
  list pages can use it the same way. Classes `.EmptyState`, `-body`, `-title`,
  `-text`, `-sunrise`. `SPEC.md` in its folder.
- `LanguageMenu` (`patterns/LanguageMenu`, boards 01 and 02, #107): links to
  the same page in each language inside a `<details>`, so it opens without
  JavaScript; the current one has `aria-current`. It takes finished text:
  the button's label and each language's own name. On phones the button is
  the globe alone. A drop-down menu (`data-menu`): Esc closes it. `open` starts it open, for the catalog's `open` and
  `long` states; pages leave it out. Classes `.LanguageMenu`, `-details`,
  `-button`, `-icon`, `-current`, `-chevron`, `-list`, `-link`.
- `Masthead` (`patterns/Masthead`, boards 01 to 23, #110): the tools row
  (`tools`), the One ink mark and the wordmark as one link home (an `<h1>`
  with `heading`), the navigation with the `current` page marked, and the
  wave with its boat, moved by CSS alone and still under reduced motion. On
  phones the navigation is a `<details>` "Sections" disclosure. Its mark is
  `oneInkMark` of `apps/web/src/core/icon.ts` redrawn as a component;
  `icon.test.ts` compares the shapes. `SPEC.md` in its folder.
- `Mascot` (`patterns/Mascot`, board 33, #146): Delta the cat or Breaker the
  gull in one of nine poses each, an inline SVG that takes the theme.
  `mascot` and `pose` (the poses are `DELTA_POSES` and `BREAKER_POSES`; a
  pose of the other one is a compile error), and `label`, finished text
  (without it the drawing is `aria-hidden`). It does not move. Its own white
  and pink are `MASCOT_COLORS`, its widths `MASCOT_WIDTH` (`--mascot-*`).
  Classes `.Mascot` (`data-mascot`, `data-pose`) and one per paint,
  `-fill-<paint>` and `-stroke-<paint>`. `SPEC.md` in its folder.
- `Notice` (`primitives/Notice`, #127): the double-ruled correction notice.
  Classes `.Notice`, `-title`, `-change`. `SPEC.md` in its folder.
- `PageHero` (`patterns/PageHero`, boards 11 to 16, #133): a list page's
  header: the page's `h1`, and its explanation. The title and the explanation sit side by side and
  stack when the header is too narrow for both columns. It takes finished
  text and ready hrefs. Classes `.PageHero`, `-head`, `-title`, `-text`.
  `SPEC.md` in its folder.
- `SourceTile` (`patterns/SourceTile`, boards 01 and 03, #113): the small
  square before a source's name, solid where the story started and
  outlined for a later source, with the site's favicon or a generic icon
  by kind (`kindOf(category)`). Plain markup without a favicon; with one,
  the `SourceTile` island. The generic icon shows by default; the favicon
  is hidden until the island marks it `data-loaded`, so a failed one, or
  any with JavaScript off, never draws a broken-image mark. Props `name`, `fill`, `kind`, `favicon`, `label` (finished text;
  without it the tile is `aria-hidden`), `size` (`small` in the
  classifieds). Classes `.SourceTile`, `-tile`, `-favicon`, `-glyph`,
  `-name`. `SPEC.md` in its folder.
  Its `large` size (56px) is a group page's heading (#136).
- `SourceRow` and `SourceList` (`patterns`, boards 15 and 16, #136): a
  source group on the sources page, its tile and name (a link to its page),
  the line under the name, its 14-day echoes as a bar with the number
  beside it, and its status in words, `red` for a problem; and one of the
  page's two groups in a `Band`, each bar against the longest in its list.
  On phones the bar goes under the name. Values: `SOURCES`
  (`--sources-*`). Classes `.SourceRow`, `-source`, `-link`,
  `-description`, `-count`, `-bar`, `-track`, `-value`, `-number`,
  `-status`; `.SourceList`, `-item`. `SPEC.md` in each folder.
- `Footer` (`patterns/Footer`, #111; the owner's mockups of 2026-12-28): the footer every
  public page ends with: the subscribe form (`SubscribeForm`, left out
  with no `subscribe` prop, when the site sends no email), the links and the notes,
  and after them the shore's picture with its CSS-only motion (still
  under reduced motion): the reef with the lighthouse and the two mascots
  seen from behind, the sea in swells that grow toward the shore. Classes
  `.Footer`, `-text`, `-columns`, `-lead`, `-brand`, `-top`, `-nav`,
  `-group`, `-link`, `-notes`, `-note`, `-bar-link`; in the picture
  `-scene`, `-decor`, `-sea`, `-swells`, `-swell`, `-water`, `-crest`,
  `-glint`, `-boat`, `-shore`, `-beams`, `-rock`, `-foam`, `-watcher`. Its
  sizes and swell timings are `--footer-scene-*` (`FOOTER_SCENE`), its
  beam and boat timings
  and link weight are `--footer-*` (`FOOTER` in `supplement.ts`); the
  field's id is `footer`, or the `id` prop where a page has a second footer. `SPEC.md` in its folder.
- `SubscribeForm` (`patterns/SubscribeForm`, an island, board 32, #145):
  the footer's form in its six states. The island checks the address on
  submit (`isEmailAddress`, never while typing), keeps what was typed, and
  while sending makes the field read-only and disables the button; a whole
  address is posted by the browser, and the server's answer (`sent`,
  `invalid`, `already`, `failed`, #81) comes back as `answer`. Messages are
  in a `role="status"` region that is always there; errors have the warning
  icon. `sent` replaces the form with Breaker the gull and the message,
  drawn without script. Values: `SUBSCRIBE` (`--subscribe-*`). Classes
  `.SubscribeForm` (`data-state`), `-form`, `-label`, `-field`, `-submit`,
  `-message` (`data-error`), `-icon`, `-resend`, `-sent`, `-sent-text`.
  `SPEC.md` in its folder.
- `MailAnswer` (`patterns/MailAnswer`, boards 30 and 31, #145): the page a
  link in an email lands on ("You are unsubscribed."): the title (the page
  header's sizes), then a band with a mascot in the rail and the heading,
  what happened, what else the reader can do, each button a plain form that
  posts where the page says, and the front-page link. No page uses it until
  the subscription backend (#81). Values: `MAIL_ANSWER`
  (`--mail-answer-*`). Classes `.MailAnswer`, `-title`, `-band`, `-art`,
  `-body`, `-heading`, `-lead`, `-note`, `-actions`, `-action`, `-home`.
  `SPEC.md` in its folder.
- `TopicHeader` (`patterns/TopicHeader`, boards 03 and 04, #125): the top of
  the topic page: the breadcrumb line with Copy link and Get the JSON, the
  headline with the echo stack and the height, and the strip of four cells
  whose lines share the strip's rows (`subgrid`). Classes `.TopicHeader`,
  `-top`, `-crumbs`, `-home`, `-here`, `-actions`, `-lead`, `-words`,
  `-kicker`, `-title`, `-fading`, `-figures`, `-height`, `-number`,
  `-delta`, `-strip`, `-cell`, `-main`, `-note`, `-long`, `-short`,
  `-dots`, `-dot`, `-ring`, `-save` (Save image, phones only, #129). Values:
  `TOPIC` (`--topic-*`). `SPEC.md` in its
  folder.
- `WhatHappened` (`patterns/WhatHappened`, boards 03, 04 and 51, #127): the
  topic page's summary in a band: labels, corrections (`Notice`), the text
  with a drop cap, the version, the line that says a model wrote it, the
  earlier versions in a `<details>`; or the note in its place. Classes
  `.WhatHappened`, `-also`, `-link`, `-labels`, `-label`, `-aside`, `-body`,
  `-drop`, `-small`, `-model`, `-earlier`, `-toggle`, `-versions`. Values:
  `SUMMARY` (`--summary-*`). `SPEC.md` in its folder.
- `Clipping` and `Clippings` (`patterns`, boards 03 and 04, #128): an echo
  as a newspaper clipping that links to the original, its shadow `red` on
  hover; and the topic page's band of them, one screen
  (`CLIPPINGS_SCREEN`) and the rest in a `<details>`, so it opens without
  JavaScript. Values: `CLIPPINGS` (`--clippings-*`). Classes `.Clipping`,
  `-source`, `-count`, `-title`, `-seen`; `.Clippings`, `-legend`, `-key`,
  `-tile`, `-list`, `-item`, `-rest`, `-all`, `-more`, `-fewer`. `SPEC.md`
  in each folder.
- `SearchBox`, `SearchResults` and `SearchNone` (`patterns`, boards 26 to
  28, #142): the search page. `SearchBox` is its header, a plain GET form
  whose large box is the header itself, the label the page's `h1`, then the
  sentence of counts (`role="status"`) and dicranum's `LinkTabs` as filters. `SearchResults`
  is a `Band` per section (Waves, Echoes, Sources), rows that are links with
  the matched words in `<mark>` (`markedParts`: the read contract's UTF-16
  ranges, sorted, merged, and left out when they do not fit), an up wave's
  height or a flat wave's dashed tag, an echo's or a source's tile
  (`tile.tsx`'s `Tile`, whose `marked` takes the name with its marks).
  `SearchNone` is the telescope, one sentence, a button and a link. Finished
  text, no island. Values: `SEARCH` (`--search-*`). Classes `.SearchBox`,
  `-form`, `-label`, `-field`, `-summary`; `.SearchResults`, `-list`,
  `-item`, `-row` (`data-kind`), `-source`, `-text`, `-title`, `-flat`,
  `-meta`, `-number`, `-new`, `-tag`, `-mark`, `-more`, `-empty`, `-after`;
  `.SearchNone`, `-rail`, `-art`, `-sea`, `-far`, `-tube`, `-sun`, `-rim`,
  `-body`, `-title`, `-text`, `-ways`, `-link`. `SPEC.md` in each folder.
- `ThemeSwitch` (`primitives/ThemeSwitch`, an island): the masthead's
  square icon button (#105) that flips `<html data-theme>` and stores the
  choice. Props `toDark` and `toLight`, its name in each theme, as finished
  text (the site passes them from its string tables); the stylesheet shows
  the one that applies. `SPEC.md` in its folder.
- `CopyLink` (`primitives/CopyLink`, an island, #125): dicranum's small button,
  that copies a page's address and then reads "Copied", or says the browser
  refused, without changing width. Hidden with scripting off. Classes
  `.CopyLink`, `-texts`, `-text`, `-other`, `-status`.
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
