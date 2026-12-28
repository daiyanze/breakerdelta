# The landing page boards (`breakerdelta.com`)

Boards for the official root domain's landing page and for the two places
on a beat's site that point at other beats (ADR 0026). Read them as
`design/README.md`, "How to read a board", says: the same canvas format
and the same rules (sample data, never rendered by their author, fix layout
mistakes in code and note them in the issue). The values are the tokens'
(`design/system/tokens.json`; the canvas's copy is identical), but unlike
the site's boards these write most colours as literal values inline rather
than as variables on `.tp` and `.tp.dk`, and draw light only: take every
value from the tokens, never from a board.

Exported on 2026-12-10 from the owner's design canvas "Breaker Delta ·
Landing page（breakerdelta.com）" (#477).

| File | Board | Size | Built in |
| --- | --- | --- | --- |
| [`LandingEn.dc.html`](LandingEn.dc.html) | Landing page, English (`/`) | 1440×3700 | #483–#487 |
| [`LandingZh.dc.html`](LandingZh.dc.html) | Landing page, Chinese (`/zh/`) | 1440×3700 | #483–#487 |
| [`LandingJa.dc.html`](LandingJa.dc.html) | Landing page, Japanese (`/ja/`) | 1440×3700 | #483–#487 |
| [`BeatSite.dc.html`](BeatSite.dc.html) | A beat's site: masthead beat switcher and footer "Sister beats" | 1440×900 | #491 |
| [`landing-strings.json`](landing-strings.json) | Every text on the boards, by board line: the landing page in en/zh/ja; the beat site (`beat_site`) in English only, its zh/ja come with #491 | | #482, #491 |

## Changed on the way in

- **"Edition" meaning a vertical is "beat"** (ADR 0026, "Words"; owner,
  2026-12-09). The canvas called a beat an edition. In the English boards
  and `BeatSite.dc.html` (exported as `EditionSite.dc.html`) every such use
  now says beat: "Beats", "Open the AI and tech beat", "[Beat name]",
  "Sister beats", "All beats at breakerdelta.com", and the anchor
  `#editions` is `#beats` in all three languages. "Edition" meaning one
  run's time slot on the newsstand (ADR 0015) does not appear here.
- The canvas's `Main.dc.html` is `LandingEn.dc.html`, and the language
  menus link to it by that name.

## Not built as drawn

- **The first screen's picture and the rules between sections** (owner,
  2026-12-12). The boards draw a framed square lighthouse beside the copy,
  with Breaker on its top edge, and a rule above every section. The page
  has neither: the first screen is an open sea seen from above, behind the
  masthead and the copy, with an island (the lighthouse, the newspaper box
  with Delta on top, a pier), Breaker flying across and the beam moving up
  and down (`packages/ui/src/patterns/LandingHero/SPEC.md`); the sea ends
  in surf. "How a wave forms" and "Run your own" lay on `tint` strips
  with waves for edges until 2026-12-19; since then every band lies on
  `paper` with space between (owner). The steps and the footer have no
  rule above them either.
- **The dashed "[Beat name]" cards** in the directory are placeholders for
  beats not yet live. They are not built: only live beats are shown
  (owner, 2026-12-09; ADR 0026, section 3).
- **The live figures and headlines** on the big card (196, 181, 171, 16, 5
  and the three waves) are sample data. The page reads them from the beat
  (ADR 0026, section 4) and hides them when it cannot.
- **The footer** follows the site's implementation
  (`apps/web/src/core/pages/footer.tsx`) where the board differs, with the
  bar's left side replaced by "© {year} Breaker Delta" (ADR 0026, section 9).
- **Links to the beat.** The boards point "Open the track record" and the
  footer's first three links at the beat's bare address. They go to
  `/record`, `/about#height`, `/about#own` and `/about#open` on the beat, in
  the page's language (ADR 0026, section 9; #486).
- **Dark mode and narrow screens** are not drawn; they follow ADR 0026,
  sections 7 and 8.

## The newspaper front page

The boards draw the first front page: the island hero and three bands. The
owner asked for a new design on 2026-12-27, looked at three prototypes, and
chose the second on 2026-12-28: the whole page set as one newspaper front
page about the product. The boards are kept as the record of what it
replaced.

- **The nameplate** (`packages/ui/src/patterns/LandingNameplate/SPEC.md`):
  the name large and centred with the round mark, Breaker standing on the
  first "e", Delta asleep on the "D" (approved 2026-12-28), and a dateline
  with a double rule over it, the one rule on the page. No section links.
- **The page** (`packages/ui/src/patterns/LandingFront/SPEC.md`): a banner
  headline and deck; the article on how a wave is measured beside the
  picture of the beat's tallest wave; today's news beside the subscription
  coupon; the sea report beside three classified notices (the read API,
  the MCP address, running your own); the index of beats and pages.
- **The footer has no subscribe form** on the landing page (owner,
  2026-12-27): the coupon holds it.
- **Left out of the prototype for now**, because the landing page reads a
  beat's board only (ADR 0026, section 4): the publishers arriving one by
  one in the picture, "who reported first", news photos, the count of
  sources read, and the choice of daily, weekly and monthly reports on the
  coupon. The picture shows the tallest wave's real heights instead.
- **The paper** is the site's `paper`; the prototype's newsprint grey was
  not chosen for the site.

## The 404 page

The boards draw no 404 page. The owner asked for one with both mascots and
approved the picture on 2026-12-28: a large "404" whose zero is Delta
curled up asleep, with Breaker calling from the top of the last four; under
it the heading ("The tide took this page."), a line on why there is nothing
here, and two buttons, to the landing page's front page and to the first
beat (`packages/ui/src/patterns/LandingNotFound/SPEC.md`).

## Open, and settled since

- **The Chinese and Japanese texts were drafts** written with the boards;
  the owner approved them as drafted (2026-12-10, #509). Where the site's
  string tables already have a text, the site's is used (#482).
- **The Japanese word for a beat is 版** (owner, 2026-12-10, #482). The
  Japanese board still says エディション, as drawn; the page uses 版, as the
  board's own hero button 「AI・テック版を開く」 does.
- **Layout mistakes** are fixed in code as each section is built and listed
  in that section's issue; none were changed in the boards themselves.
