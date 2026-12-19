CREATE TABLE IF NOT EXISTS mail_notes (
  id TEXT PRIMARY KEY,
  receipt_code TEXT NOT NULL UNIQUE,
  body TEXT NOT NULL,
  name TEXT,
  reply_to TEXT,
  ip_hash TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'picked_up', 'delivered', 'read', 'archived')),
  label TEXT CHECK (label IS NULL OR label IN ('ok', 'spam', 'abusive')),
  created_at TEXT NOT NULL,
  delivered_at TEXT,
  read_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_mail_notes_ip_hash_created ON mail_notes (ip_hash, created_at);
CREATE INDEX IF NOT EXISTS idx_mail_notes_created ON mail_notes (created_at);
