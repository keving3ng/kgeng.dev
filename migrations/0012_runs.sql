CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  started_at TEXT NOT NULL,
  meters REAL NOT NULL CHECK (meters > 0),
  moving_seconds INTEGER NOT NULL CHECK (moving_seconds > 0),
  shape TEXT
);
