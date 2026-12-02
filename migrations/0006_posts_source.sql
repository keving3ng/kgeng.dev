-- Posts can come from Notion sync (Kevin) or be written directly by Bullpen (Leon).
-- Notion sync must never overwrite or delete bullpen rows; bullpen posts carry a markdown body
-- instead of Notion blocks.
ALTER TABLE posts ADD COLUMN source TEXT NOT NULL DEFAULT 'notion' CHECK (source IN ('notion', 'bullpen'));
ALTER TABLE posts ADD COLUMN markdown TEXT;
