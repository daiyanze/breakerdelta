---
title: Following along.
summary: Editions, search, the feed, the API and the email.
updated: 2026-12-11
group: reading
order: 13
---

## Editions

Each run makes an edition: the front page as it stood at that run. With the
default schedule that is one edition an hour (setting
`runIntervalMinutes`).

The front page shows the latest edition only and no longer lists the
earlier ones. The site offers the
editions of the last 7 days, today included, by default (setting
`editionDays`). Every edition has its own address, `/edition/` followed by
its time slot.

## Search

Search looks in three places at once:

- waves, by their headlines and summaries;
- echoes from the last 14 days, by their sources' own headlines, exactly as
  published;
- sources, by name and description.

## The feed and the API

The site publishes an Atom feed of new waves at `/feed.xml`, with one feed
per language (`/zh-hans/feed.xml`, `/ja/feed.xml`).

The public API at `/api/v1` serves the same data the pages show: the
board and each topic, as JSON. One client
may make 60 requests a minute by default (setting `apiRateLimit`); past
that it gets a 429.

## The email

Where a site sends email, the form in its footer subscribes you. You get a
link by email first; the subscription starts only when you open it, within
48 hours by default (setting `pendingDeleteHours`).

- **Daily**: one email each morning with the new waves, at 08:00 in the
  site's time zone by default (settings `mailSendTime` and `timeZone`).
- **Weekly**: one email a week, on Mondays by default (setting
  `mailWeeklyDay`).
- **Monthly**: one email on the first day of a month, about the month that
  ended.

The form has a checkbox for each, all ticked: untick the ones you do not
want before you subscribe. Every email links to unsubscribe. The daily,
weekly and monthly emails also link to "Manage subscription": your
preferences page, where you tick the reports you get and the categories
whose new waves you want to hear of. Opening it changes nothing. The daily
and weekly emails' link to switch to the other one makes that the only
report you get.

## Languages

The site is in English, Chinese and Japanese by default (setting
`languages`). The language menu at the top of every page switches between
them; summaries are translated, and echo headlines stay as their sources
published them.
