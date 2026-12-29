# See and overrule the belonging check from the desk

**What it is.** The section "Echoes that may not belong" of the desk's
Topics tab (ADR 0047): how many echoes the belong step checked in the last
7 days, and those it found not to belong, by topic. Ticking some and
sending posts to `/admin/tab/restore`, which overrules the answer and puts a
removed echo back (`DeskActions.restoreEchoes`,
`apps/pipeline/src/core/topic-corrections.ts`). `belongMode` is a row of the
Settings tab.

**How to reach it.** `bun scripts/verify-local.ts get "/admin?tab=topics"`.

**Correct looks like:**

- After a run the count is above 0. The fake model finds every echo to
  belong, so no topic is listed: to see one, set `belongs = 0` on a row of
  `echo_checks` in the instance's own database first.
- With `record`, a listed echo says "still in the topic"; with `apply` one
  taken out says "taken out". A topic with more than half listed says so.
- Restoring: 303 to `/admin?tab=topics&done=restored`; the echo moves to the
  restored list; one `topic_echo_restore` row in `desk_audit`.

**Check it:**

```sh
bun scripts/verify-local.ts up
bun scripts/verify-local.ts sql "SELECT output FROM run_steps WHERE step = 'belong'"
bun scripts/verify-local.ts get "/admin?tab=topics"
bun scripts/verify-local.ts down
```
