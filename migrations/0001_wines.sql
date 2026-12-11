-- One row per bottle. The full record is JSON so the app can add fields without migrations.
CREATE TABLE IF NOT EXISTS wines (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS wines_updated_at ON wines (updated_at);
