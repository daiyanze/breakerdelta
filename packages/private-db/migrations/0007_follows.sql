-- ADR 0041: wave alerts by email. Migrations only add.
-- What a reader follows: a category (`target` = category key) or one wave
-- (`target` = the topic's id). Removing a follow deletes its row: these are
-- the reader's choices, like their subscriber row.
CREATE TABLE IF NOT EXISTS follows (
  subscriber_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (subscriber_id, kind, target),
  CONSTRAINT follows_kind CHECK (kind IN ('category', 'topic'))
);
CREATE INDEX IF NOT EXISTS follows_target ON follows (kind, target);
-- One alert email to the list per run that had alerts; its deliveries are
-- `deliveries` rows whose send_id is this table's id.
CREATE TABLE IF NOT EXISTS alert_sends (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'sending',
  created_at INTEGER NOT NULL,
  CONSTRAINT alert_sends_status CHECK (status IN ('sending', 'sent', 'held'))
);
-- One content event (the content database's `events.id`) a reader is told
-- of, once. `send_id` is null while it waits (the reader had their alert
-- emails for the day), then the alert send that carried it.
CREATE TABLE IF NOT EXISTS alert_items (
  subscriber_id TEXT NOT NULL,
  event_id INTEGER NOT NULL,
  trigger TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  send_id TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (subscriber_id, event_id),
  CONSTRAINT alert_items_trigger CHECK (trigger IN ('category', 'rising', 'corrected', 'withdrawn'))
);
CREATE INDEX IF NOT EXISTS alert_items_send ON alert_items (send_id);
-- How far the alert step has read the content database's `events`: one row.
CREATE TABLE IF NOT EXISTS alert_progress (
  name TEXT PRIMARY KEY,
  last_event_id INTEGER NOT NULL
);
