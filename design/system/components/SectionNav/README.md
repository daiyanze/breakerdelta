# SectionNav

The front page's section bar (owner, 2026-12-20: "【头版】的新闻和顶部菜单条
中间加入板块导航条，参考 newyorktimes，鼠标悬停后提供下拉菜单"). Not on the
boards.

## What the owner asked for

- A row of the sections (categories) between the masthead and the front
  page's news, as a newspaper site has under its masthead.
- A menu that drops down when the pointer is on a section.

## The bar

One row of category names spread over the page's width, each with a small
chevron. A name is a link to that category's item in the categories block
lower on the same page (a category has no page of its own yet). The order
is fixed, the order of the categories' own list, so a name stays where a
reader found it last time; a category with no wave in the edition is left
out. Under the two-column breakpoint the row scrolls sideways and has no
chevron.

No rule under the row (owner, 2026-12-13: no horizontal rules between
sections). The name under the pointer stands on `tint`.

## The panel

With a pointer on a name, a panel opens under the row, as wide as the
page: at its left the category's name, the count of its waves and a link
to its place on the page; beside them its tallest waves, six at most, in
columns, each a row with the wave's height (red for a wave formed today)
and its title. The panel lies over the news, so it is `paper` in a thin
`ink` frame, as the language menu's list is.

The panel opens on hover only, with no script. It repeats waves the page
lists in the categories block, so a keyboard or a touch screen loses
nothing: the name's link leads there.
