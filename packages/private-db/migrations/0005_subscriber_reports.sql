-- ADR 0040: a subscriber picks any of the report emails, not one edition.
-- One column per report, 1 = gets it, 0 = does not. NULL on a row made
-- before this migration: that row still follows its `edition` (morning =
-- daily only, weekly = weekly only) and gets no monthly email until the
-- reader chooses it. Migrations only add; `edition` stays and is kept
-- written for older code.
ALTER TABLE subscribers ADD COLUMN daily INTEGER;
ALTER TABLE subscribers ADD COLUMN weekly INTEGER;
ALTER TABLE subscribers ADD COLUMN monthly INTEGER;
