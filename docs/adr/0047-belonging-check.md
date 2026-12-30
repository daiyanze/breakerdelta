# 0047 A model checks that echoes belong before a topic forms a wave

Date: 2026-12-29. Status: proposed. Amends #675 (what comes between assign
and compute). The owner chose all three layers of the plan on 2026-12-29,
with this one recording only for its first three days.

## Context

On 2026-12-29 a wave about a model release held echoes about unrelated
things that share a word with its name. Assign (one call for 20 echoes and
a shortlist of topic names) had placed them, `validateAssignments` checks
ids only, and the attention call is told that the items are one story. So
nothing asked whether an echo belongs, and each wrong echo from a new
source counted toward the wave.

Two rules in code come first (the same plan, #834): assign sees two of a
topic's titles beside its name, and refuses vague new names and lopsided
groups. They cost no call, and catch only what words show.

## Decision

1. **A step, `belong`**, after `assign` and before `attend`. It takes the
   topics that would form a wave were the attention gate open, then the
   waves on the board, then those gone flat, that have echoes not checked yet, and asks for each, at most
   `belongPerRun` (6) calls a run, which of its earliest `belongEchoes` (20)
   unchecked echoes are not part of the story. A topic in ebb does not count as
   about to form until new echoes bring it back. Each echo is asked about once
   per topic. Existing waves are so each checked in the first runs after
   the release.
2. **Input**: the topic's name, up to `belongKnown` (6) titles already found
   to belong, and the echoes by id, title and excerpt. No source, URL or
   count. They are data inside a marker pair (invariant 6). The call uses
   the assign chain; in doubt, the prompt says, an echo belongs.
3. **Answer**: a list of ids and nothing else. One that was not offered voids
   the answer (invariant 2).
4. **Code decides** (`belongDecision` in `packages/core`, invariant 1). Up to
   half of a topic's echoes: they leave it, and assign may place them again,
   never in the same topic (nor in one it is merged into). More than half: it is not clear which part is the
   story, so none leaves; a topic that is not a wave yet is held back, and a
   wave is marked on the desk.
5. **No answer**: a topic about to form waits for the next run, at most
   `belongWaitRuns` (3) runs since its last answer; then the other rules
   decide alone. With no
   model on the chain nothing waits.
6. **Records.** `echo_checks` has a row per echo and topic: the answer, who
   gave it, when the echo was taken out and when an editor overruled it.
   `topic_holds` has the topics a run held back, so computing the slot again
   gives the same waves. A held topic is still computed, so an early signal
   already shown ebbs as any other; it only cannot rise to a wave. Migration 0030, additive.
7. **The desk** lists the last 7 days' findings by topic on the Topics tab,
   with a box to restore each. A restored echo, or one an editor placed, is
   never asked about there again.
8. **`belongMode`**: `off`, `record` or `apply`. The default is `record`:
   answers are stored and listed, nothing else changes. `apply` acts on them,
   earlier records included. The owner turns it on, from the desk's
   Settings, after three days of records and with the eval's targets met: at
   most 3% of the echoes that belong named, at least 80% of the others.

## Consequences

- At most 6 more calls a run on the assign chain, about 1,500 tokens in and
  200 out each by estimate.
- A summary written before an echo it cites was taken out no longer cites
  it. When that was all it cited, it is not shown until the next version, as
  after a desk correction that moves every cited echo.
- The model can be wrong both ways. The eval measures it on invented titles
  (`evals/cases/belong/`), the records on real ones.

## Alternatives

- Ask the attention call the same question: it runs once for most topics,
  not when echoes join a wave, and its prompt says the items are one story.
- Compare titles by word overlap or embeddings: overlap is what let these
  echoes in, and echoes in another language share no word. Embeddings need a
  second kind of model service.
- Act at once, without a recording phase: the owner chose to look first.
