-- Runs for the homepage: start time, distance, moving time and a 72-point hill shape (JSON, or NULL
-- when sent without samples). No names, notes, places or heart rate. Filled by POST /api/cms/runs
-- and served, summarised, by GET /api/runs.
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  started_at TEXT NOT NULL,
  meters REAL NOT NULL CHECK (meters > 0),
  moving_seconds INTEGER NOT NULL CHECK (moving_seconds > 0),
  shape TEXT
);
