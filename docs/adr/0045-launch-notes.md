# 0045 A line on what each new launch is

Date: 2026-12-21. Status: proposed. Builds on the new launches lane (新品,
owner 2026-12-21: PRs #761, #762, #764, #770).

## Context

The 新品 lane lists new launches from the launch sites (Product Hunt, Show
HN, GitHub's breakout repositories, Hugging Face, ...) by their source's own
title (invariant 2). Such a title often says little: "Sloop",
"example-org/tiny-vision", "Quillmark". The owner asked (2026-12-21, "做")
for the planned follow-up: a model writes one line per launch on what it is
and how to try it.

## Decision

1. **A step, `launch-notes`**, after `categorize` and before `publish`. It
   reads the lane of the site's latest board (`Edition.launches`, ranked by
   code), takes those with no line yet in the lane's order, at most
   `launchNotesPerRun` (setting, default 12; 0 turns it off), and asks the
   summarize chain, in one call, for one line each in every language of the
   site. A launch left out is asked again at the next run while it is on
   the lane. The job queue (ADR 0025) does not answer it.
2. **Input.** Each launch by a ref (`l1`, `l2`, ...): its source's own
   title, its fetch group's name and its excerpt cut to 400 characters.
   No id, address, height, rank or count (invariants 1 and 2). Titles and
   excerpts are fetched text: they go to the tool-less call as data only
   (invariant 6), as the other prompts do.
3. **Prompt `launch-v1`** (`packages/judge/src/launch-prompt.ts`): one
   sentence, what it is first, then how to try it only when the data says
   so; nothing the title and excerpt do not say; no address, command, code
   or markup; nothing on popularity. A launch it cannot describe is left
   out rather than guessed.
4. **Checks** (`validateLaunchNotes`): an offered ref, named once; every
   language asked and no other; each text names no address its launch's
   title and excerpt do not hold (`nameCitesNoAddress`) and holds no
   markup (`writesNoMarkup`). A note that fails is dropped; the rest stand.
5. **Storage**: a new table `launch_notes` (migration 0027), one row per
   launch, language and board slot, the Traditional Chinese written with
   the Simplified (ADR 0032). Rows are only added (invariant 4). The read
   layer gives each `Launch` its `notes`: the latest per language at or
   before the board.
6. **Shown** under the launch's title, in the page's or reader's language
   only: the front page's and the waves page's 新品 band (`SourceEchoes`
   `summary`), the reports' 新品 section (`ReportIssue` launch `note`) and
   the morning email's 新品 block.

## Consequences

- At most one call a run on the summarize chain, recorded in `model_calls`
  under `summarize` with its prompt version.
- A launch gets its line a run after it first shows (the step reads the
  site's latest board, and this run's board shows once the run is done).
- The eval gains the task `launch` with one synthetic case
  (`evals/cases/launch/`), scored with the step's own check.
