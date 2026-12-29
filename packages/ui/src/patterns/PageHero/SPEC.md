# PageHero

## Purpose

The header the list pages share (#133): a large title on the left, a
paragraph of explanation on the right. Used
by the data page for its sources. Server-rendered, not an island. The design also names it
for the track record, About and the source detail page, whose boards add
parts that are not built here.

## Design

- `design/newspaper/README.md` (owner, 2026-12-27/28) is what it looks
  like now: the title centred in the front sheet's banner size, the
  explanation centred under it, a double rule closing the head. The boards
  below are its earlier look; their sizes for the title are no longer used.
- `design/system/components/PageHero/README.md`: the title in `display` at
  weight 900, clamp(56px, 7.6vw, 116px) on desktop and 52px on phones; the
  explanation 22px (19px on phones) in `ink-2`, at most 30em wide; the two
  stack when there is not enough width.
- Boards 11 to 16: `design/boards/Changes2.dc.html` and
  `design/boards/Changes2Mobile.dc.html`, `design/boards/Echoes2.dc.html`
  and `design/boards/Echoes2Mobile.dc.html`,
  `design/boards/Sources2.dc.html` and
  `design/boards/Sources2Mobile.dc.html`. From them: the title's and the
  text's line heights and the title's tracking, and the two columns' widths
  (480px and 380px), which set when the parts stack.
- All of these are `PAGE_HERO` in `src/tokens/supplement.ts`
  (`--page-hero-*`): the type scale has no style for a page title or its
  explanation.
- The parts stack when the header is narrower than both columns and the gap
  between them (480 + 72 + 380 = 932px; more when a word of the title is
  wider than 480px), by wrapping; the sizes switch at the two-column
  breakpoint. A title word is broken only when it is wider than the header
  itself (the boards' title would overflow a phone there). A long word of
  the text is broken inside its column, where the boards' would widen it.
- Spacing takes tokens: `space-8` (72px; `tokens.json`: "左栏与右栏的
  间距") between the parts where the boards have 64px, `space-4` when
  stacked; around the header `space-7` above
  and `space-6` below where the boards have 48px and 40px, and `space-5`
  above and below on phones where they have 28px.
- `preview.html` sets the title at 84px, the text at 20px and narrower
  columns (380px and 320px), in a card; the README's sizes and the boards'
  columns are used.
- A Chinese or Japanese title: line height 1.16 and no tracking
  (`design/system/README.md`, "标题行高 1.16 到 1.3，字距 0"). On a Chinese or
  Japanese page the page's own rules (#147, `src/styles/base.css`) set the
  text around it.

## Props

- `title`: the page's `h1`, a sentence or a question, finished text in the
  page's language.
- `text`: the explanation, finished text.
- `level`: 2 makes the heading an `h2`, for a second part of a page that
  has its `h1` already (the sources on the data page).

## States

- `default`: board 11's title and text.
- `long`: a title with a word wider than its column on desktop, where the
  parts stack, and wider than a phone, where it breaks; a long text.
- `zh`, `ja`: board 11's header in each language.
- `long-zh`, `long-ja`: a long title and text.

## Do not

- Put it on a page whose `Masthead` has `heading`: the page would have two
  `h1`.
- Add a figure row, a breadcrumb or an icon here: the boards that have them
  are other issues'.
