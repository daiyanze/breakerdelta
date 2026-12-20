# 0040 Subscribers pick any reports, all by default

Date: 2026-12-20. Status: accepted. Amends 0012 ("each subscriber chooses
one" of the daily and weekly emails).

## Decision

A subscriber gets any of the report emails: daily, weekly and monthly.
Each is a 1-or-0 column on `subscribers` (private database, migration
0005). A new subscriber gets all of them unless the form posted
a choice (`SubscribeRequest.reports`); the preferences page has one
checkbox per report, and saving with none ticked unsubscribes.

Rows made before migration 0005 have null in the new columns and keep what
they had: `daily` and `weekly` follow `edition`, and they get no monthly
email until the reader ticks it. No row is changed by the migration.

The emails' "Switch to weekly" and "Switch to daily" links keep their
meaning: one report, the other one off.

The monthly email goes out on the first day of a month at the send time,
about the month that ended: its content is that month's report (the
`report` read query, the same as the monthly report page), with the guide
when one passed its checks (ADR 0039) and the tallest waves
(`weeklyMailWaves` of them). A month with no wave is held (#83). Its sends
are recorded in a table of their own, `monthly_sends` (migration 0006), so
`sends` and its CHECKs stay as they are (owner's choice, 2026-12-20); its
deliveries are `deliveries` rows like the other editions'.

Mail goes out by email only. Other channels (chat bots, webhooks) are not
planned for now (owner, 2026-12-20).

## Why

The owner asked for reports to be optional with every report on by
default. Several reports a reader can mix fit the daily, weekly and
monthly report pages better than one exclusive edition.

## Consequence

`edition` is kept and written (as the first report the reader gets) so the
desk's counts and older code read sensible values; dropping it takes two
releases. The desk counts readers per report, and a reader of both counts
in both.
