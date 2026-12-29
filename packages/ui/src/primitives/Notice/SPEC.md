# Notice

## Purpose

The correction notice (#127): a small double-ruled box, as a newspaper
prints a notice, with a red bold title that carries the time, what changed,
and that the original stands beside it. On the topic page (`WhatHappened`)
and in the desk's preview of a correction. Not an island.

## Design

- `design/system/components/Notice/README.md`: a 1px `ink` frame with a
  second 1px outline 3px outside it, square corners. `design/system/README.md`,
  "更正": the title "用 `red` 加粗".
- `design/boards/Topic2.dc.html` (board 03).
- The README's other form, the notice of a wave going out with its ripple,
  went with the front page's section that showed it.

## Props

- `title`: finished text with the time.
- `text`: what changed, with the language it is written in.
- `kept`: the sentence that the original is kept.

## States

- `default`: board 03's correction.
- `zh`: a Chinese one, whose full-width stop brings its own space.

## Do not

- Use it for a plain message to the reader: that is dicranum's `Alert`.
