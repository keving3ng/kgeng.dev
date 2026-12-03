/** D1 reads and writes for the single-row `bullpen_snapshot` table (migration 0007). */
import { type BullpenSnapshot, parseBullpenSnapshot } from './_snapshotSchema'

const SNAPSHOT_ROW_ID = 1

export interface StoredSnapshot {
  snapshot: BullpenSnapshot
  /** ISO time kgeng.dev received the snapshot. */
  receivedAt: string
}

/** Replaces the stored snapshot. Callers pass a snapshot that already passed the schema. */
export async function saveBullpenSnapshot(db: D1Database, snapshot: BullpenSnapshot, receivedAt: string): Promise<void> {
  await db
    .prepare(`
      INSERT INTO bullpen_snapshot (id, snapshot, received_at) VALUES (?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET snapshot = excluded.snapshot, received_at = excluded.received_at
    `)
    .bind(SNAPSHOT_ROW_ID, JSON.stringify(snapshot), receivedAt)
    .run()
}

/**
 * Returns the stored snapshot, or null when none was pushed yet. The stored JSON is re-validated
 * so a row written by anything other than the PUT route can never reach the public page.
 */
export async function loadBullpenSnapshot(db: D1Database): Promise<StoredSnapshot | null> {
  const row = await db
    .prepare('SELECT snapshot, received_at FROM bullpen_snapshot WHERE id = ?')
    .bind(SNAPSHOT_ROW_ID)
    .first<{ snapshot: string; received_at: string }>()
  if (!row) return null

  let raw: unknown
  try {
    raw = JSON.parse(row.snapshot)
  } catch {
    return null
  }
  const parsed = parseBullpenSnapshot(raw)
  return parsed.ok ? { snapshot: parsed.snapshot, receivedAt: row.received_at } : null
}
