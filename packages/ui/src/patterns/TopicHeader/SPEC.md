# TopicHeader

## Purpose

The top of the topic page (#125): the headline, the summary under it, and
beside them the wave's news image and the actions. Used on
`/topic/<slug>`. Server-rendered; the `CopyLink` in it is an island, the
earlier versions are a `<details>`.

## Design

- `design/system/components/TopicHeader/README.md` (owner, 2026-12-22). It
  replaced boards 03, 04, 44 and 51 for this part of the page.
- Tokens: `TOPIC` in `src/tokens/supplement.ts` (`--topic-*`), and the
  front page's lead (`--mosaic-*`) for the headline and the picture's
  column.

## Props

- `id`: the headline's id, which names the section.
- `title`: the headline and its own language. Left out inside a
  `StorySheet`, which sets the headline with this `id`: then there is no
  `<h1>` here, and the picture stands over the words in one column.
- `notes`: lines under it, each a list of runs: finished text, or a
  `{ text, lang }` in its own language (the name of a topic merged in).
- `summary`: `published`, with `cautions` (what to know before reading,
  unverified first), the `body`, `corrections` newest first, `by` (that a
  model wrote it, linked to who does what) and the `earlier` versions; or
  `withdrawn` or `none`, a note in its place.
- `image`: the publisher's image (ADR 0031), with its size when known and
  its credit; left out, there is no picture.
- `copy`: `CopyLink`'s props. `json`: the JSON's path and the link's text.
- `save`: the tall share card's path, file name and text (#129); left out
  when the topic has no card. Shown on phones only.

## States

- `default`: with an image. `plain`: without one.
- `corrected`: a correction and earlier versions. `open`: those unfolded.
- `unverified`: both cautions.
- `flat`, `merged`: a line under the headline.
- `withdrawn`, `none`: the note in place of the summary.
- `save`: with Save image, on phones only.
- `long`: words wider than a phone.
- `zh`, `ja`: each language's own text.

## Do not

- Put anything over the image, or crop it.
- Show a model's text on a topic whose summary is withdrawn or not there.
- Pass a model-written URL or source name: every link is built by code.
- Make Copy link a link, or show it where it cannot copy.
