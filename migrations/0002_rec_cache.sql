-- Recommendation results are cached for a day so repeat visits don't re-run the web search.
CREATE TABLE IF NOT EXISTS rec_cache (
  key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
