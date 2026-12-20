-- ADR 0040: the monthly edition's sends, one row per month, in a table of
-- their own (owner, 2026-12-20): `sends` keeps its CHECKs as they are. Its
-- deliveries are rows of `deliveries` whose send_id is this table's id. A
-- month is decided once: queued ('sending', then 'sent') or 'held' when no
-- wave was up in it. Migrations only add.
CREATE TABLE IF NOT EXISTS monthly_sends (
  id TEXT PRIMARY KEY,
  period TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'sending',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  CONSTRAINT monthly_sends_status CHECK (status IN ('sending', 'sent', 'held'))
);
