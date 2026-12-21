# 0039 A report's guide is written by a model

Date: 2026-12-20. Status: proposed (agent); the owner accepts it by merging.
Touches no invariant: code still chooses a report's waves, their order and
every number on the page (invariant 1); the model cites waves by ref only
(invariant 2); a new version is a new row (invariant 4).

## Goal

The daily, weekly and monthly reports (owner, 2026-12-20) list a period's
waves by their peak, each with the summary its own page shows. That is a
list. A reader with five minutes wants to be told what the period was
about before reading the items. The owner asked for it on 2026-12-20: "我们
的额外功能是 LLM 生成具体文章来导读当前时间段的主要内容". The guide is
that article: a headline and two to four paragraphs above the lead.

## Who decided what

Marked per lesson L16.

| Value | Decided by |
| --- | --- |
| Reports get an article written by a model that leads the reader through the period | owner, 2026-12-20 |
| Code picks the waves and their order; the model writes prose about them and cites them by ref | agent's proposal (follows invariants 1 and 2, and the plan of 2026-12-17) |
| The writer reads the waves' published summaries, not echoes or pages | agent's proposal |
| A guide that fails a check is discarded as a whole; the page then shows the last one that passed, or none | agent's proposal |
| The guide call runs on the summarize chain, recorded as task `summarize`; the job queue does not answer it | agent's proposal |
| `guideHours` daily 6, weekly 24, monthly 24; `guidesPerRun` 2; `guideWaves` 12; at least 3 summarised waves | agent's proposal |
| Everything else below | agent's proposal |

## Decision

1. **A new step, `guide`**, after `commit` and before `publish`
   (`apps/pipeline/src/core/guide.ts`). It reads each kind's report through
   the read query layer, as the mail step reads an edition: the report as
   the site shows it while the run is going (the board of the latest
   finished run).
2. **When.** A period that is still open gets a version when it has none,
   and again once its latest version (published or discarded) is at least
   `guideHours` of its kind old. The period before it gets one last version
   (`final`) at the first run that sees it as over. Last versions go first;
   at most `guidesPerRun` calls a run, the rest wait. `guideHours` 0 for a
   kind, or `guidesPerRun` 0, turns guides off. With no summarize chain the
   step is skipped.
3. **Input.** The report's first `guideWaves` waves by peak that have a
   published summary, each as a ref (`w1`, `w2`, ...), its title, that
   summary, its category and whether it formed in the period, plus the kind
   of period and whether it is over. No height, rank, count, source, date
   or address. A period with fewer than three such waves gets no call. The
   titles and summaries are model text made from fetched text, so they go
   in as data in a tool-less call (invariant 6), escaped as the summarize
   prompt's are.
4. **Output** (`GuideResultSchema`, strict): per language a title and one
   to four paragraphs, each with its text and the refs of the waves it is
   about. The schema has no field for a height, a rank or an order.
5. **Checks** (`validateGuide`), the first that fails names the discard:
   `contract`; `languages` (exactly one text per language asked for); `ref`
   (every ref was offered, and none is written inside a text); `address`
   and `markup` (as summaries: `nameCitesNoAddress`, `writesNoMarkup`);
   `facts` (no name or figure that none of the offered titles and summaries
   holds: `unsupportedFacts`, #659). A summary that fails the facts rule is
   published with a label, because it is the only text a wave has. A guide
   is an extra, so it is not published at all.
6. **Storage** (migration `0026`): `report_guides`, one row per version
   (`kind`, `period`, `version`, `status`, `failed`, `final`, `slot`,
   writer, model, prompt version), and `report_guide_texts`, one row per
   language with its title and its paragraphs as JSON, each with the ids of
   the topics code mapped its refs to. Traditional Chinese is written with
   the Simplified (ADR 0032). The data export publishes both tables.
7. **Reading.** `Report.guide` in the read contracts: the latest published
   version written at or before the board's run, in the site's languages,
   each paragraph with the slugs of the cited waves still on the site (a
   merged topic counts as its survivor). The report page shows the text in
   the page's language only, with the cited waves as links under each
   paragraph, and one line saying a model wrote it and what code checked.
8. **Prompt** `guide-v1` (`packages/judge/src/guide-prompt.ts`), with eval
   cases in `evals/cases/guide/`; the eval scores it with the step's own
   `validateGuide` on the summarize chain. Amended 2026-12-21 (owner: the
   guide read as a list of events, one topic per paragraph): `guide-v2`
   writes one article on the period's through-line, each paragraph tied
   to the one before by a relation the summaries state or by comparison,
   the last paragraph closing on what the stories leave open. The
   contract, the checks and the page are unchanged; the next version of
   each period's guide is written with it.

## Consequences

- At the defaults a site makes up to six guide calls a day once it has run
  for a while (four for the day, one each for the week and the month), plus
  three last versions at the turn of a day, week or month. Each is one call
  of a few thousand tokens.
- Free model tiers that answer `429` leave a period without a guide until
  a later run; the page is the same as before this ADR.
- A guide is one run behind the board it describes, as a mailed edition is.
- The facts check is strict and literal: a guide that writes "EU" when the
  summaries write "European Union" is discarded. The eval's `publishable`
  column measures how often that happens; relaxing the rule is a later
  decision with that number in hand.
- A guide is not corrected when a wave it cites is corrected or withdrawn
  later. The next version is written from the summaries as they then are;
  a `final` guide stays. The desk has no action on guides yet.

## Not decided here

Guides by mail, guides in `/api/v1` and `/mcp`, a desk action to withdraw a
guide, and a spot-check of the Chinese and Japanese texts in the eval.
