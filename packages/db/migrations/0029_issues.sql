-- The number of each edition, "No. 13" in the newspaper's dateline: one
-- row per finished run, numbered in the order the runs finished. Kept
-- apart from `runs`, whose rows retention removes, so a number never
-- changes and the count never shrinks. The runs still kept when this
-- migration runs are numbered from 1 in slot order.
-- Migrations only add. docs/schema.md describes them.
CREATE TABLE issues (
  slot TEXT PRIMARY KEY NOT NULL,
  number INTEGER NOT NULL UNIQUE
);
INSERT INTO issues (slot, number)
  SELECT slot, ROW_NUMBER() OVER (ORDER BY slot) FROM runs WHERE status = 'done';
