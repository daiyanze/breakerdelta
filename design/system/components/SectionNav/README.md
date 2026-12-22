# SectionNav

The front page's section bar (owner, 2026-12-20: "【头版】的新闻和顶部菜单条
中间加入板块导航条，参考 newyorktimes，鼠标悬停后提供下拉菜单"; the same day:
"做出更精湛的设计"). Not on the boards.

## What the owner asked for

- A row of the sections (categories) between the masthead and the front
  page's news, as a newspaper site has under its masthead.
- A menu that drops down when the pointer is on a section.
- A finer design than the first one, which was a plain row and a list.

## The bar

One row of category names spread over the page's width. A name is a link
to that category's item in "Top of each section" (`FrontBlocks`) lower on the same page (a
category has no page of its own yet). Beside each name is a chevron, a
button of its own, as on the newspaper site the owner pointed to: it opens
the category's panel from a tap or the keyboard (Enter or Space; Esc or a
click outside closes it; one panel is open at a time).

The order is fixed, the order of the categories' own list, so a name stays
where a reader found it last time; a category with no wave in the edition
is left out. Under the two-column breakpoint the row scrolls sideways,
names only.

No rule under the row (owner, 2026-12-13: no horizontal rules between
sections). The item under the pointer, or the one whose panel is open, is
`paper` on `ink`, as the masthead's current section is, with its chevron
turned up. The panel's frame starts at the item's foot, so the two read as
one tab.

## The panel

As wide as the page, under the row, three columns with small words over
the second and third, as a newspaper's index has:

1. The category: its name in the display face, the count of its waves and
   a link to its place on the page.
2. "Tallest wave": the category's tallest wave as a headline, what the
   sources say of it cut to `SECTION_NAV.summaryLines` lines (when the
   edition carries its summary), and its height on a small block of `sun`,
   the lead tile's block made smaller.
3. "Also in this section": the next waves, five at most, each a row with
   its height (red for a wave formed today) and its whole headline.

The panel lies over the news, so it is `paper` in a thin `ink` frame, as
the language menu's list is. No shadow.

## Motion

A panel under a pointer waits `SECTION_NAV.wait` before it opens, so a
pointer crossing the row on its way elsewhere opens nothing, and stays as
long after the pointer left, so the way down into the panel does not lose
it. It fades in over `SECTION_NAV.move` while sliding down
`SECTION_NAV.rise`. A panel opened from the button is there at once. With
reduced motion nothing slides or fades.
