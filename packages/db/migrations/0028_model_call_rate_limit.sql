-- What a 429 (rate limited) answer said, on its `model_calls` row: the
-- seconds the provider said to wait (`retry-after`, or Gemini's
-- `retryDelay`) and which limit it hit, `minute` or `day`, when its error
-- named one. Values only, never the error's text. Null on other rows and
-- on rows written before this.
-- Migrations only add. docs/schema.md describes them.
ALTER TABLE model_calls ADD COLUMN retry_after_seconds INTEGER;
ALTER TABLE model_calls ADD COLUMN limit_window TEXT;
