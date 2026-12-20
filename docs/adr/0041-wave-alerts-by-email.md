# 0041 Wave alerts by email

Date: 2026-12-20. Status: accepted. Builds on 0012 (the mailing list) and
0040 (readers pick any reports). Issue #666.

## Decision

A reader can follow a category or one wave and get an email when
something happens to it:

- a followed **category**: a new wave formed in it (`wave_formed`);
- a followed **wave**: it rose (`wave_rising`), or its summary was
  corrected (`corrected`) or withdrawn (`withdrawn`). A followed wave that
  went flat (`went_flat`) is unfollowed by itself.

Alerts go by email only (owner, 2026-12-20): no personal feed, no chat
channel. Keyword follows are a later phase (owner, 2026-12-20): matching
words against model-written headlines in three languages needs data on
hits and false alarms first.

The pipeline reads the content database's `events`, which the commit and
changes steps already write, after the last one it read; whether a wave
formed or rose stays code's (invariant 1). Each reader and event becomes
one `alert_items` row, once. Every run with waiting items makes one
`alert_sends` row and one delivery per reader in the shared `deliveries`
table, so retries, bounces and stops work as for the editions. All of a
run's news for a reader is one email.

A reader gets at most `alertMailsPerDay` alert emails a day in `timeZone`
(default 3, owner, 2026-12-20). The reports (daily, weekly, monthly) do
not count, and they are not merged on a day when several fall together
(owner's option A, 2026-12-20). Items past the limit wait and go in the
reader's first alert email of the next day.

The first time the step runs it starts at the newest event, so turning
alerts on, or mail on, does not mail the past.

Follows are kept in the private database (`follows`, migration 0007),
keyed by the subscriber, and changed on the preferences page the email
links lead to (the subscriber token, no account). A topic is followed by
its id, so a merge or a new slug does not lose it. A reader who
unsubscribes gets no alerts; their follows stay until they come back or
their row is deleted.

## Why

The owner asked for follow alerts with a push cap, by email only. The
event feed already records every trigger, so alerts need no new decision
in code, only a reader for it.

## Consequence

New private tables `follows`, `alert_sends`, `alert_items` and
`alert_progress` (migration 0007, additive). A new setting
`alertMailsPerDay`. The preferences page gains a wave alerts part.

Amendment (2026-12-20, second PR): a reader follows one wave from an
email. Every wave in the daily, weekly and monthly emails, and every new
wave in a category alert, carries the reader's own link
`/subscription/follow?token=&topic=<slug>`. A link scanner opens every
link in an email, so that GET only shows the wave and a button; the
button's POST follows it. `GET /subscription?token=` shows the
preferences page with no change (the alert email's "manage" link). The
site has no sign-in, so a topic page offers no follow button: it would not
know the reader. The desk's Recent sends lists the alert sends.
