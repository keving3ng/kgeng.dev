-- Mail room CMS inbox (SITE-50, plan in docs/mail-room.md §1, §3 "Retention", build ticket 4).
-- Kevin can star a note in the admin inbox; starred notes are kept past the 180-day cleanup.
ALTER TABLE mail_notes ADD COLUMN starred INTEGER NOT NULL DEFAULT 0 CHECK (starred IN (0, 1));
