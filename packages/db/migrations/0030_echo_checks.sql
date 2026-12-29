-- ADR 0047: does every echo of a topic belong to its story? One row per
-- echo checked in a topic: the model's answer (`belongs`), when code took
-- the echo out of the topic because of it (`removed_at`, null when it did
-- not), and when and by whom the desk overruled it (`restored_at`,
-- `restored_by`). The answer is never edited. topic_holds: the topics that
-- may not form a wave in a run, `waiting` for an answer or because the
-- model says most of their echoes do not belong (`mostly_off`); compute
-- leaves them out of that slot. No text in either.
-- Migrations only add. docs/schema.md describes them.
CREATE TABLE IF NOT EXISTS echo_checks (
  topic_id TEXT NOT NULL,
  echo_id TEXT NOT NULL,
  slot TEXT NOT NULL,
  belongs INTEGER NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_version TEXT,
  at INTEGER NOT NULL,
  removed_at INTEGER,
  restored_at INTEGER,
  restored_by TEXT,
  PRIMARY KEY (topic_id, echo_id),
  CONSTRAINT echo_checks_belongs CHECK (belongs IN (0, 1))
);

-- The desk's list: the latest echoes found not to belong.
CREATE INDEX IF NOT EXISTS echo_checks_off ON echo_checks (belongs, at);
-- Assign reads, by echo, the topics it was taken out of.
CREATE INDEX IF NOT EXISTS echo_checks_echo ON echo_checks (echo_id);

CREATE TABLE IF NOT EXISTS topic_holds (
  slot TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  PRIMARY KEY (slot, topic_id),
  CONSTRAINT topic_holds_reason CHECK (reason IN ('waiting', 'mostly_off'))
);

CREATE INDEX IF NOT EXISTS topic_holds_topic ON topic_holds (topic_id, slot);
