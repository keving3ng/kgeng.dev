-- The public output world: one tile per shipped change, holding only an approved project key
-- (NULL = unnamed bucket) and the ship day. Filled by POST /api/cms/output-world (Bullpen's public
-- feed) and served by GET /api/output-world.
--
-- A placed tile never moves: (q, r) is unique and the trigger below refuses to change a tile.
-- `id` is the placement order.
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

-- Single row: when the last feed that added tiles arrived.
CREATE TABLE IF NOT EXISTS output_world_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  updated_at TEXT NOT NULL
);
