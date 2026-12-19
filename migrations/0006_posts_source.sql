ALTER TABLE posts ADD COLUMN source TEXT NOT NULL DEFAULT 'notion' CHECK (source IN ('notion', 'bullpen'));
ALTER TABLE posts ADD COLUMN markdown TEXT;
