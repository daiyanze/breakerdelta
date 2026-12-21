# 0043 The board is ranked by rise

Date: 2026-12-21. Status: accepted. Amends 0038 (radar decides the board),
on rank only.

## Decision

Under radar, the waves on the board keep radar's `wave` state as the
candidates, but their order is no longer heat now. Each wave is ranked by
its rise: for every run in the last `riseHours` (24), its heat less its
heat at the run `riseHours` before it (the latest run at or before then;
0 when it was not a wave or an ebb). Its score is the largest of those
gains, so a new wave scores its whole heat. Ties go to the higher heat,
then the smaller topic id. `riseScores` and `rankByRise` in `@bd/core`
compute it from `event_points`; the compute step writes it as
`wave_points.rank`, so the front page, the ranking and the morning email
all follow it.

The setting `waveRankOrder` (`rise`, default; or `heat`, radar's digest
order) chooses it, and `riseHours` sets the window.

## Why

The owner did not want to label waves by hand. A backtest over 12 days
of runs used outside coverage as the label: a wave counts as big when
Techmeme carried it, or a Hacker News story about it reached 100 points,
within 48 hours of its first sighting. Of the hourly top 10, 54% had
coverage ranked by rise, 50% by heat (peak), and 47% by summed heat. The
plain 24-hour change of heat now scored 42%, which is why the score is the
best gain over the window and not the change now. Of the top 20 over the
whole period, the figures were 75%, 70% and 40%. Rise also led on new
source groups joining in the next 72 hours: 17%, against 12% for peak.
The gap between rise and peak is small, and within the error on the
hourly measure; the owner chose rise on 2026-12-21.

Limits: 12 days of data; Techmeme and Hacker News lean to tech, so policy
and finance stories are undercounted; Hacker News is also one of the
sources.

## Consequence

New settings `waveRankOrder` and `riseHours`. A rank is no longer always
in height order: a shorter wave that is climbing can stand above a taller
one. Heights shown are unchanged. Reports and their tallest-wave lists
still sort by peak height.
