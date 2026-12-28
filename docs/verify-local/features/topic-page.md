# Read a topic's page

**What it is.** `/topic/<slug>` is one topic's page (owner, 2026-12-22):
the headline with the summary and the news image, the wave's height over
time with a mark to drag, who had the story first, and what to read next.

**How to reach it.** `up --fixtures busy`, then a headline, an index row or
any other topic link on the front page; `/zh-hans/topic/<slug>` and
`/ja/topic/<slug>` are the other languages. Not every topic the busy front
page links to has a page in the fixture set.

**Correct looks like:**

- `get /topic/chipmaker-board-founder-ceo` on `busy`: 200. The saved file
  holds `<article class="StorySheet"` (the newspaper's story page,
  2026-12-28): "Infrastructure and chips" linking to
  `/section/infrastructure-chips`, the headline centred as the page's one
  `<h1>`, "6 independent sources, 31 echoes"; then, in the wide column,
  `<section class="TopicHeader"` with "Includes “Chipmaker founder ousted”, merged on Nov 14 with 9
  reports.", the summary, "Correction, Nov 18 at 09:30:", "Written by AI,
  version 3, Nov 19 at 14:08" (a link to `/about#who`), a closed `<details>`
  "Earlier versions (2)", "Copy link" and "JSON"
  (`/api/v1/topics/<slug>`: `api.md`).
- The same file, after it in the wide column: 196, "Now, Nov 19, 14:00"
  and "6 sources, the latest is DEV.to top posts" on the water. Beside
  them, right of a thin line (under them at 390 wide), "The wave in
  figures": Height now 196, High water "205, Nov 13", Became a wave "Nov
  12", From first report to wave "1 h", Ahead of the mainstream press
  "3 h"; under it "Read next" with 181, 171 and 144 ("5 sources, down
  18%"), one under another. Then, across the page, "Who had it first" with six
  sources from "Hacker News front page and Show HN" (Nov 12, 16:40, 9
  reports) to "DEV.to top posts", and between 17:05 and 19:30 "18:00: it
  became a wave." with "Seen 3 h before the mainstream press."; a closed
  `<details>` "See all 31 reports" with the other 25.
- `get /zh-hans/topic/chipmaker-board-founder-ceo`: the same in Chinese
  ("谁先说的", "看全部 31 条报道", "接着读"). The sources' headlines stay in
  the language they were written in.
- `get /topic/chipmaker-founder-ousted`: merged, so it redirects (301) to
  `/topic/chipmaker-board-founder-ceo`; `get` follows it. So do
  `/zh-hans/topic/chipmaker-founder-ousted` and `/ja/...` (to the same
  language) and any query on them (a QR code's `?utm_source=qr`).
- `get /topic/ai-lab-sued-over-agents`: "Unverified" and "We could not
  confirm this with enough first-hand sources." before the summary.
- `get /zh-hans/topic/six-banks-offline`: "未读原文" and "没有读原文。"
  before the summary.
- `get /topic/retailer-extension-recall` (its summary is withdrawn): "We
  withdrew this summary on Nov 19 at 12:20." in the summary's place, no
  `TopicHeader-body` and no "Written by AI".
- `get /topic/open-weights-quarter-price`: "No summary yet." in the
  summary's place; "Read next" goes by the sources' own headlines. One scan:
  level water with 126 on it, no mark and no hint.
- `get /topic/chipmaker-arizona-plant-delay` (flat): "This wave went flat on
  Nov 12." under the headline; pale water, the mark at 142, "Nov 10, 09:00",
  "at its peak".
- `get /topic/nope`: 404, the not-found page (#138): the masthead, a large
  "404" whose zero is the cat asleep and whose last four carries the gull
  (2026-12-28), "The tide took this page.", and links to the front page and
  to search.
- With no fixtures (`up`, the site reading `content.db`), `get /topic/nope`
  is 404 with the same not-found page, and `get /topic/<slug>` is 200 for
  each topic `up` in `content.db`, saved, not printed.
- In a browser: a mouse over the water moves the mark, and the height, the
  time and the line change with it; leaving gives them back. A finger drags
  it and leaves it where it was put; the page still scrolls up and down over
  the water. Tab reaches the mark (a focus ring round the water) and the
  arrow keys move it by one scan. With JavaScript off the water says the
  last scan, and there is no hint.
- In a browser: Copy link puts the page's address (no query, no fragment) on
  the clipboard and reads "Copied"; with no `navigator.clipboard` it reads
  "Not copied". With JavaScript off it is not shown, and the JSON is.
- No horizontal scrollbar from 1440 to 320, in either theme; from 960 up a
  source is one row, below it its headline is a line of its own.

**Check it:**

```sh
bun scripts/verify-local.ts up --fixtures busy
bun scripts/verify-local.ts get /topic/chipmaker-board-founder-ceo
bun scripts/verify-local.ts get /zh-hans/topic/chipmaker-board-founder-ceo
bun scripts/verify-local.ts get /topic/chipmaker-founder-ousted
bun scripts/verify-local.ts get /topic/ai-lab-sued-over-agents
bun scripts/verify-local.ts get /zh-hans/topic/six-banks-offline
bun scripts/verify-local.ts get /topic/open-weights-quarter-price
bun scripts/verify-local.ts get /topic/retailer-extension-recall
bun scripts/verify-local.ts get /topic/chipmaker-arizona-plant-delay
bun scripts/verify-local.ts get /topic/browser-ships-local-model
bun scripts/verify-local.ts get /ja/topic/browser-ships-local-model
bun scripts/verify-local.ts get "/ja/topic/chipmaker-founder-ousted?utm_source=qr"
bun scripts/verify-local.ts get /topic/nope
bun scripts/verify-local.ts down
```

**Edges.** A headline is shown in its own language: on `/zh-hans/` a topic
with no Chinese headline keeps its source's. A topic whose summary is
withdrawn or not there yet is named by its first source's headline alone.
The number of sources at the mark is said only when the topic's reports add
up to its own count; else only the latest source is named. A topic imported
from before 1.0 has a page of its own (`imported.tsx`).
