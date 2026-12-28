CREATE TABLE IF NOT EXISTS output_world_details (
  ref TEXT PRIMARY KEY,
  tile_project TEXT,
  tile_day TEXT NOT NULL,
  tile_n INTEGER NOT NULL CHECK (tile_n >= 0),
  project TEXT NOT NULL,
  title TEXT,
  why TEXT,
  who TEXT,
  claude_cost_usd REAL,
  generated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS output_world_details_tile ON output_world_details (tile_day, tile_project, tile_n);
