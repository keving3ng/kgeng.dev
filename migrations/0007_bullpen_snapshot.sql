-- Latest public snapshot of the Bullpen office, pushed by Bullpen (PUT /api/cms/bullpen-snapshot)
-- and served on /bullpen. Single row (id = 1); each push replaces it. `snapshot` holds JSON that
-- already passed the allowlist schema in functions/api/bullpen/_snapshotSchema.ts.
CREATE TABLE IF NOT EXISTS bullpen_snapshot (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  snapshot TEXT NOT NULL,
  received_at TEXT NOT NULL
);
