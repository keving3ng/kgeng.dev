CREATE TABLE IF NOT EXISTS output_world_tiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project TEXT,
  day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  q INTEGER NOT NULL,
  r INTEGER NOT NULL,
  UNIQUE (q, r)
);

CREATE TRIGGER IF NOT EXISTS output_world_tiles_keep_placed
BEFORE UPDATE ON output_world_tiles
BEGIN
  SELECT RAISE(ABORT, 'a placed tile never changes');
END;

CREATE TABLE IF NOT EXISTS output_world_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
);
