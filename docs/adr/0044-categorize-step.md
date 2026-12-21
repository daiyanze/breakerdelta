# 0044 A step gives recent waves with no category one

Date: 2026-12-21. Status: proposed. Amends #655 (a topic keeps the
category it was created with) on topics created without one.

## Context

The owner (2026-12-21) found the reports' "Other" section much longer than
every other section. On the board of 2026-12-20, 98 of 111 waves had no
category. The assign model (#655) names a category only when it makes a
new topic, as an optional field, and the free models on the chain mostly
leave it out; nothing asks again, so the topic stays without one for life.

## Decision

1. **A step, `categorize`**, after `guide` and before `publish`. It takes
   the topics a run made (not imported, not merged away) with no category
   that stood as a wave at a run in the last 31 days, tallest first by
   their highest point, at most `categorizePerRun` (setting, default 30;
   0 turns it off), and asks for one key of `topicCategories` each in one
   call.
2. **Input** by ref (`t1`, `t2`, ...): the topic's English title (its
   latest published summary's, else assign's name) and that summary's
   body when there is one. No height, rank, count, source or address
   (invariants 1, 2). Titles and summaries are data inside `<data>` with
   `<` and `>` escaped (invariant 6).
3. **Checks** (`validateCategories`): a ref not offered, a ref named twice,
   or a key not in `topicCategories` is dropped; the rest stand.
4. **Write**: `topics.category` only where it is still null, so a
   category assign or the desk gave is never changed. A topic left without
   one is asked again next run.
5. **Chain and prompt**: the summarize chain, as the guide's (ADR 0039),
   without its job queue; prompt `categorize-v1`
   (`packages/judge/src/categorize-prompt.ts`); eval task `categorize`
   with cases in `evals/cases/categorize/` (`citations`: answers the step
   keeps whole; `agreement`: topics with an expected key that got it).

## Consequences

- One more call a run on the summarize chain while topics lack a category;
  none once they all have one. The existing backlog clears in a few runs.
- A topic's category can now be set after it was created, once. Reports,
  the front page's categories and the mail read it as before.
- The assign prompt is unchanged: a new topic still gets its category there
  when the model gives one.
