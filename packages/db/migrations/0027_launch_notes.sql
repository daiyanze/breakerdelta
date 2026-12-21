-- ADR 0045: a new launch's line (新品). One row per launch, language and
-- run that wrote it: one line on what the launch is and how to try it,
-- written by a model from the launch's own title and excerpt and checked
-- by code (no address, no markup). The site shows the latest row per
-- launch and language. Rows are only added (invariant 4).
-- Migrations only add. docs/schema.md describes them.
CREATE TABLE IF NOT EXISTS launch_notes (
  echo_id TEXT NOT NULL,
  lang TEXT NOT NULL,
  slot TEXT NOT NULL,
  text TEXT NOT NULL,
  writer TEXT NOT NULL,
  model TEXT,
  prompt_version TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (echo_id, lang, slot)
);
