ALTER TABLE mail_notes ADD COLUMN pickup TEXT NOT NULL DEFAULT 'pending' CHECK (pickup IN ('pending', 'picked_up', 'delivered'));

UPDATE mail_notes SET pickup = CASE
  WHEN status = 'delivered' OR delivered_at IS NOT NULL THEN 'delivered'
  WHEN status = 'picked_up' OR label IS NOT NULL THEN 'picked_up'
  ELSE 'pending'
END;
