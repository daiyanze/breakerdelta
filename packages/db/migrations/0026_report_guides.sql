-- ADR 0039: a report's guide. One row per version of the article a model
-- wrote to lead a reader through a period's report (a day, a week from its
-- Monday, a month), and its text per language. A new version is a new row;
-- the site shows the latest published one. A discarded row keeps the name
-- of the check it failed and has no texts. `paragraphs` is a JSON array of
-- `{ text, topics }`: the topic ids code mapped from the refs the model
-- cited. Rows are only added (invariant 4).
-- Migrations only add. docs/schema.md describes them.
CREATE TABLE IF NOT EXISTS report_guides (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  period TEXT NOT NULL,
  version INTEGER,
  status TEXT NOT NULL,
  failed TEXT,
  final INTEGER NOT NULL DEFAULT 0,
  slot TEXT NOT NULL,
  writer TEXT NOT NULL,
  model TEXT,
  prompt_version TEXT,
  created_at INTEGER NOT NULL,
  CONSTRAINT report_guides_kind CHECK (kind IN ('daily', 'weekly', 'monthly')),
  CONSTRAINT report_guides_status CHECK (status IN ('published', 'discarded')),
  CONSTRAINT report_guides_final CHECK (final IN (0, 1))
);

-- A period's latest version.
CREATE INDEX IF NOT EXISTS report_guides_period ON report_guides (kind, period, created_at);

CREATE TABLE IF NOT EXISTS report_guide_texts (
  guide_id TEXT NOT NULL,
  lang TEXT NOT NULL,
  title TEXT NOT NULL,
  paragraphs TEXT NOT NULL,
  PRIMARY KEY (guide_id, lang)
);
