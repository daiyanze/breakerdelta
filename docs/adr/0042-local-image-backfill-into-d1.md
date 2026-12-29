# 0042 The news image backfill from the owner's machine, into D1

Date: 2026-12-20. Status: proposed (agent); the owner accepts it by merging.
Builds on 0031 (news images). An exception to invariant 7 (single writer).

## Who decided what

Marked per lesson L16.

| Value | Decided by |
| --- | --- |
| A mode of `bun run images` that runs on the owner's machine and writes the image addresses into the deployed D1 through the wrangler signed in there | owner, 2026-12-20, in the project thread ("本地能不能跑？然后上传数据到 D1？", then "加") |
| Exception to invariant 7 for this mode, written down here | owner, 2026-12-20, same thread |
| Everything else below (the write guard, literals, the flags) | agent's proposal, not reviewed |

## Decision

`bun run images --d1` runs the pipeline's own backfill
(`apps/pipeline/src/core/image-backfill.ts`, `backfillImages`) in a
process on the operator's machine instead of in the pipeline Worker:

- **Same rules.** The same code reads the board, skips the waves that
  have an image or whose image the desk hid, and reads pages with the
  pipeline's `fetchPage`, `keepImage` and `checkImage`: the same
  User-Agent (`userAgent(canonicalOrigin)`), the same size and time
  limits, `noimageindex` and `max-image-preview:none` clear the image,
  `newsImagesOffGroups` is honoured, an address must pass the `HEAD`
  check, and only the address and its declared size are stored, never
  the image. It does nothing while `newsImages` is off. The settings are
  the deployed instance's, read from D1.
- **Same database.** Reads and writes go to the deployed content
  database through `wrangler d1 execute <name> --remote` (the
  `scripts/wrangler-d1.ts` Database port), with the operator's own
  wrangler sign-in. The database name is the one `apps/pipeline/wrangler.jsonc`
  binds as `DB`. No token of the pipeline is needed.
- **One write only.** The handle refuses every statement that is not a
  single `SELECT`, except the one update `keepImage` makes:
  `image_url`, `image_width` and `image_height` of one echo, by id. It
  runs no batch. So nothing else in either database can be written
  through it, whatever the code above asks.
- **Parameters as literals.** `wrangler d1 execute --command` binds no
  parameters, so each is written into the statement as an SQLite literal
  (a string quoted with its quotes doubled, a number, `NULL`); a `;`
  outside quotes is refused, so a statement is always one.
- **Data stays data (invariant 6).** It prints positions and counts. On a
  failed write wrangler's output is not shown, since it would hold an
  image address; on a failed read it is (ids and slots only).
- `--dry-run` reads and fetches but sends no update; `--local` uses
  wrangler's local copy instead of the deployed database.

## Why

`bun run images --url` (#745) asks the pipeline Worker to read the pages.
The owner asked to run the backfill on their own machine and send the
result to D1. It needs no probe token, and (the agent's note) a page that
refuses Cloudflare's addresses may still answer a home network. The
fetching rules stay in one place because the code is the same.

## Invariant 7, the exception

Invariant 7 says only `apps/pipeline` writes the content database. This
mode is the pipeline's code, but its process is not the pipeline's
runtime. The exception is narrow: it writes the three image columns of
`echoes`, which hold a publisher's preview address and nothing a reader
of the site could not have got from the run itself; the columns are
already rewritten in place by every run's enrich step (they are not
append-only data); the guard in `scripts/wrangler-d1.ts` refuses any
other write, and its tests say so. Nothing in `apps/*` imports it.

A run and this mode can write the same echo at the same time. Both write
the result of the same rules on the same page, so the last write wins
with the same kind of value.

## Consequence

New `scripts/wrangler-d1.ts` and its tests; `scripts/backfill-images.ts`
gains `--d1`, `--database`, `--local` and `--dry-run`. AGENTS.md's
invariant 7 names this exception. Each statement is one wrangler call
(about a second), so a board of 50 waves takes a few minutes.

## Amendment, 2026-12-30: removed

The owner chose to delete the internal tools the site does not need. `bun run
images`, `/__images`, `scripts/backfill-images.ts` and
`scripts/wrangler-d1.ts` are gone, and invariant 7 has no exception again. New
waves get their images from the enrich step, as before.
