# The site as a newspaper

The owner asked on 2026-12-26 for the site to read as a printed newspaper
that is also a data site, and worked the design out on a prototype over
the next two days. This file records what was decided there; the prototype
itself is not in the repository. Each component's `SPEC.md` cites the
section it comes from.

## Decisions (owner, 2026-12-27 and 2026-12-28)

- The front page holds news only. It must read as a newspaper, not as a web
  page: no grid of equal cards; stories of different sizes in real text
  columns.
- One algorithm sets every page: it takes the edition's stories and sets a
  new page for each edition (`apps/web/src/core/pages/sheet.ts`).
- No long narrow strips of text: a story's measure grows with its text, and
  no story is narrower than two of the sheet's six columns.
- Thin lines separate the columns and the stories ("分栏 细线",
  2026-12-28). This is the exception to the site-wide rule of 2026-12-13
  against rules between sections.
- A story's line under its headline has a small pale area chart of the
  wave, the sources and the echoes, and no wave height number
  (2026-12-27). The briefs show the number.
- The subscribe form is one module of the page, of a fixed size, with no
  frame, and with Breaker (the gull) (2026-12-27).
- The reports to get, in the subscribe form, are three small drawn
  newspapers (daily, weekly, monthly), their stacks one, three and five
  sheets thick; each says how often it comes, and a chosen one carries a
  red round stamp with the character for "subscribed" (a tick in the other
  languages).
- The stories that do not get a module are briefs: an index by section, a
  wave height, a headline and one sentence each, unlike the main stories
  and easy to scan (2026-12-27).
- A wave with no news image has no picture; an image is shown whole with
  its credit (the rules of 2026-12-22 and ADR 0031 stand).
- The nameplate is the landing page's (`LandingNameplate`): Breaker on the
  first "e", Delta on the "D". Under it the dateline with the tear-off
  calendar, then one row of sections.
- The mascots keep their own colours in the dark theme.
- The reader's pages are printed in black ink (#191919) on the newsprint
  grey, in pale ink on near-black at night, and their text is set in the
  serif, justified where it runs as paragraphs; the small lines (bylines,
  credits, counts) stay in the sans. The owner pointed at the prototype as
  the design on 2026-12-29, when the built pages had kept the site's navy
  and sans. The landing page, the docs, the desk and the emails keep Tide
  Paper's colours until the owner says otherwise (`NEWSPRINT`,
  `Document`'s `sheet`).
- The tools over the name (language, theme) are small and have no frame;
  the search is a page in the row of sections.
- On the front page the dateline ends with the steps to the edition
  before and the one after (`/edition/<slot>`); the latest has none after
  it. After the date, a small menu ("Editions") lists the day's finished
  runs, each a link, this one marked; it is a `<details>`, so it works
  with no script. The issue number is not built: no read tells how many
  editions there have been.
- Headlines, decks and the line under them are centred; the text is
  justified. Under the text of the stories that head a module, the first
  eight of a page, stands what the others wrote ("各方报道"): one headline
  a source, the earliest first, six under the page's first story and four
  under the others, then the link to all of them on the story's page.
- The front page ends with the briefs: the early signals and the new
  launches that stood under the news left it on 2026-12-29.
- A section's page opens with its head: its page number, its name centred
  as the page's heading, and its count of waves.
- The subscribe module is centred: Breaker over "把这份报纸寄给你", the
  three papers, the field.

## The colophon

Every reader's page closes with a strip over the footer: a double rule,
then three parts with thin lines between them. The paper's name and what
it is; the index of its pages ("本期各版") in two columns, each name
joined to its page number by a dotted leader; the edition's date, its time
and how many waves it holds. The prototype also numbered the issue; the site keeps no count of its
editions, so the colophon names the edition by its date and time.

## The sheet

Six columns with a 28px gutter from 960px; one column under it. A band is
a row of modules whose widths are one of 4+2, 2+2+2, 2+4, 3+3. The first
band is the tallest wave on four columns and the second on two. A wave at
least two and a half times the next gets a banner headline across the
sheet. The subscribe module takes a two-column place in the band under
the lead. A module shorter than its band takes the next stories, set
smaller, while they fit.

Headlines are `display`; 40px for the lead (58px as a banner), 30, 27 and
22px for modules of four, three and two columns, 19px for a story under
another. Text is `body` at 16px, justified, in two columns of its own from
three columns on; a picture takes one of the two, or floats at the end of
a two-column module.

## The story page (2026-12-28, set to the prototype 2026-12-29)

A wave's own page is the prototype's story page. A small line first: the
section with its page number, and the way back to the front page. Then the
headline centred in the banner's size, the summary's first sentence under
it as the deck, one line of sources and echoes, and a double rule.

Below, two columns with a thin line between. Two thirds: the news image
whole, the rest of the summary in two columns with a drop capital (one
column on a phone), its corrections and who wrote it, then "From the
sources": every echo by day in the order it came, a row its time, its
source and the source's own headline as a link, the earliest tagged; the
first fourteen show and one button opens the rest. One third, the rail:
the wave's height over its life as a pale area with the echoes as small
bars under the same span, the facts as a dotted list, who reported first
(the first source with its time, the others with how much later), where
the echoes came from as bars, and five other stories of the section.
Under both, the stories before and after this one in the latest edition.

Left out against the prototype: a source here is a source group (the read
contract has no publisher). The rail's chart tells a run's height and
time under a pointer or the arrow keys (`StoryChart`). The chart that could be dragged, "Who had it first" and "Read
next" are gone from this page; their facts are in the rail and the list.
A wave with no published summary shows no model-written word: its
neighbours are named by their first source's headline.

## The back issues (2026-12-28, set to the prototype 2026-12-29)

The owner's decision: the reports are part of the back issues. One page
(`/reports`, "Back issues" in the navigation), with no hero: its name is
a small line, and the calendar is the page. For each month, newest first,
the month's report as a strip (a drawn paper with two sheets under it,
the month, the lead's headline, a line of figures, "Read the monthly
report" at the end), then a calendar of the month's weeks, Monday first,
the weekdays written out. A day with a daily report is a cell with its
number large, its tallest wave's title and a small line of figures,
linking to that report; a day with none is its number in grey. The eighth
column, on a tone, is the week's report with the week's number. Thin lines
between cells. The latest issue's day is red, as the tear-off calendar's
month. On a phone a week is a list of its days that have a report, then
the week's report.

Left out against the prototype: the figures ("60 waves, tallest 173")
stand only on the latest day, week and month. A report's archive entry
names a period's lead and nothing else, so an earlier period's counts
need a field in the read contract, which is the owner's to approve.

## Page headers and the 404 page (2026-12-28)

Every list or text page (`PageHero`: about, privacy, terms, sources, the
ranking, the back issues, the archive before 1.0) opens as the story page
does: its title centred in the banner size, one or two lines of
explanation centred under it in grey, and a double rule that closes the
head. The 404 page is the approved picture with the two mascots
(`LandingNotFound`): a large "404" whose zero is Delta asleep and whose
last four carries Breaker calling; the two ways out are the front page and
search.

## The data page (2026-12-27, 2026-12-28; nearer the prototype 2026-12-29)

The owner's decisions: one page holds the data (tables, charts, fields
that filter), and the sources are listed on it instead of on a page of
their own. `/data`, "Data" in the navigation where "Sources" was. Its
head is a section page's: the page number, "Data" and the span of days
on one line over a thin line. Then three fields in a row (peak day,
category, words in the title) and one sentence of what they leave
("16 waves and 162 echoes match"); two charts side by side with a thin
line between them (waves by peak day, a pale smooth area from three days
on, and waves by category); two lists side by side (the days a section
had at least twice its usual waves, and who held the page each day: the
day's tallest wave and its part of the day's heights); the table of every
wave, sorted by a click on a column's head, as cards on a phone; a cross
table of category by week or day, counting waves, echoes, sources or the
tallest peak. Everything follows the three fields. Then the sources under
their own head, as their page had them; `/sources` goes to
`/data#sources`.

Left out against the prototype, because the read contracts have a wave's
counts and not its echoes one by one: the company and source-group
fields, the most-named companies and who was named more, the publishers
with the most reports and who reported early, how long a story stays
warm, how a story spread, and the small chart in each row of the table.
They need a read of echoes by day (and a rule that names companies),
which is the owner's to approve.

The fields, the table and the charts are dicranum's, in its newspaper theme
(ADR 0046); the component is `DataDesk`. The rows are the waves of the
two latest monthly reports, at most the tallest fifty of each. Since
2026-12-29 the page also reads `coverage()`, the last 31 days' echoes of
the waves (a wave, a source group, when first seen), and counts from them
in the browser: the source group field, the groups with the most echoes,
who reports early, how long a story stays warm, how a story spread, and
the table's echoes by day. An echo's time is when the site scanned it,
which the page says. Not built: the prototype's counts by company (no
rule names a company yet) and by publisher (a source here is a group).

## What was taken off (owner, 2026-12-29)

The owner: "we build to the new layout, the old is deleted". Taken off:
the components no page showed any more (`FrontBlocks`, `Newsstand`,
`BackIssues`, `NewsstandCat`, `EditionPaper`, `NextEdition`, `Headline`,
`WaveLife`, `FirstSeen`, `NextWaves`), and a source group's own page with
its components (`SourceHeader`, `ScanHistory`, `SourceEchoes`,
`SourceMembers`, `RelatedWaves`): `/sources/<group>` goes to the sources
on the data page for good, and a group's name there is plain text. The
old addresses keep their redirects. `life.ts` (the chart's curve) lives
in `WavePeek` now.

## Search, about and the text pages (2026-12-29)

To the prototype: the search page has a page's head (number, name), the
box in the middle (`SearchBox` with `heading`), and its results in one
column with a wave's height in a gutter before its headline
(`SearchResults`). On every reader's page (`data-sheet`) a `Band` is a row
of a page of text: a column `FRONT_SHEET.column` wide under a thin rule,
its name a small bold side heading, which sets about, privacy and terms
as the prototype draws them; the about page's two drawings are small and
have no frame. The page numbers follow the colophon: data 11, search 12.

## A report's issue (2026-12-29)

A daily, weekly or monthly issue is set as the prototype's report page: a
way back to the back issues, the kind's name and the period in one head,
one sentence of the period's figures, then a wide column and a rail behind
a thin rule. The wide column keeps the guide article (coordinator's choice
while the owner was away; his to change) above the ten tallest waves,
ranked with a numeral, one sentence and their figures. The rail counts the
waves by category as bars and lists the newly formed ones. The remaining
waves follow by category.

## Subscription pages (2026-12-29)

The pages a link in an e-mail lands on (`MailAnswer`) and the preferences
page (`SubscriptionPrefs`) are one centred column on the newspaper's
pages, by CSS alone under `:root[data-sheet]`: the mascot over the title
on the first, a head over a double rule and the form's groups between thin
rules on the second. The report choice on the preferences page is the three small
newspapers of the subscribe form, with what each brings listed under them.

## The archive before 1.0, and two emails (2026-12-29)

The owner agreed to the prototype's pages `#old`, `#old-day` and
`#old-topic` and its alert and confirm emails (2026-12-29).

- `/archive` is the list of days (`OldIssues`): a month's name beside its
  days, each day a large numeral with its weekday, its first title, the
  next two on a quiet line and its count. A day opens `/archive/<day>`.
- `/archive/<day>` is that day's old edition: a page's head, one sentence,
  the entries numbered, each with one sentence of its old text and whether
  it was the topic's first appearance; the days before and after under it.
- An imported topic's page is set as a story (`StorySheet`): the note in a
  box under the headline, the old text, the old editions it was in as the
  rail's facts, and the pages its text linked to by day.
- The read contract's `Archive` carries what these need: each day's first
  titles (`leads`) and each entry's old text (`summaries`).
- The alert email opens with one sentence, names each kind of news over a
  thin rule, and sets each wave as a red dot, its title, one sentence and
  its figures; it says how many alert emails a day there are at most. The
  confirm email is one centred column. Neither carries the gull: an email
  has no picture of the site's to load.

## By company on the data page (2026-12-29)

The owner agreed to a list of 34 companies (the `companies` setting,
defaults in `packages/contracts/src/companies.ts`): a company that no echo
names takes no place; Sam Altman, Jensen Huang and Zuckerberg count for
their companies and Musk for none; a product or a subsidiary counts for
its parent; a Chinese page shows the common Chinese name where there is
one, an English or Japanese page the English name. Code reads an echo's
title against the list (`companiesIn` in `packages/core`); no model does.
The data page gains a company field, "Companies named most" and "Who is
named more" (the last 7 days against the 7 before, as two dots on a line).
