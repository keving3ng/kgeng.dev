/**
 * Kevin's mail room inbox in the CMS (SITE-50, docs/mail-room.md §1 and build ticket 4):
 * list, read, star, archive, delete, plus the 180-day retention cleanup (run on each list).
 * Note text is untrusted visitor data: the CMS renders it as plain text, never as HTML or links.
 */
import type { MailLabel } from './_store'

const DAY_MS = 86_400_000

export const MAIL_INBOX_LIMITS = {
  /** Delivered notes older than this are deleted unless starred (plan §3 "Retention"). */
  RETENTION_DAYS: 180,
  /** Most notes one list returns (newest first). The site-wide cap is 200 a day. */
  MAX_LIST: 500,
} as const

/** A note as Kevin sees it in the CMS. Never includes the IP hash. */
export interface InboxNote {
  id: string
  receipt_code: string
  body: string
  name: string | null
  reply_to: string | null
  status: string
  label: MailLabel | null
  starred: boolean
  created_at: string
  delivered_at: string | null
  read_at: string | null
}

type InboxRow = Omit<InboxNote, 'starred'> & { starred: number }

/**
 * Delete notes past retention: anything Bullpen or Kevin has handled (status other than
 * `received`, so a note still waiting for pickup is never lost), not starred, and older than
 * 180 days counted from delivery (or from arrival when it was never delivered, e.g. spam).
 */
export async function deleteExpiredMailNotes(db: D1Database, now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - MAIL_INBOX_LIMITS.RETENTION_DAYS * DAY_MS).toISOString()
  const { meta } = await db
    .prepare(
      `DELETE FROM mail_notes
       WHERE starred = 0 AND status <> 'received' AND COALESCE(delivered_at, created_at) < ?`,
    )
    .bind(cutoff)
    .run()
  return meta.changes ?? 0
}

export async function listInboxNotes(db: D1Database): Promise<InboxNote[]> {
  const { results } = await db
    .prepare(
      `SELECT id, receipt_code, body, name, reply_to, status, label, starred, created_at, delivered_at, read_at
       FROM mail_notes ORDER BY created_at DESC, id DESC LIMIT ?`,
    )
    .bind(MAIL_INBOX_LIMITS.MAX_LIST)
    .all<InboxRow>()
  return (results ?? []).map(toInboxNote)
}

export interface InboxUpdate {
  starred?: boolean
  /** Only `true`: mark read (sets `read_at` once). */
  read?: true
  /** `true` archives; `false` moves an archived note back to the inbox as read. */
  archived?: boolean
}

/** Apply an update; returns the note afterwards, or null if the id is unknown. */
export async function updateInboxNote(db: D1Database, id: string, update: InboxUpdate, now: Date): Promise<InboxNote | null> {
  const at = now.toISOString()
  const statements: D1PreparedStatement[] = []
  if (update.starred !== undefined) {
    statements.push(db.prepare('UPDATE mail_notes SET starred = ? WHERE id = ?').bind(update.starred ? 1 : 0, id))
  }
  if (update.read) {
    statements.push(
      db
        .prepare(
          `UPDATE mail_notes SET read_at = COALESCE(read_at, ?),
             status = CASE WHEN status = 'archived' THEN status ELSE 'read' END
           WHERE id = ?`,
        )
        .bind(at, id),
    )
  }
  if (update.archived === true) {
    statements.push(db.prepare("UPDATE mail_notes SET status = 'archived' WHERE id = ?").bind(id))
  } else if (update.archived === false) {
    statements.push(
      db
        .prepare("UPDATE mail_notes SET status = 'read', read_at = COALESCE(read_at, ?) WHERE id = ? AND status = 'archived'")
        .bind(at, id),
    )
  }
  if (statements.length > 0) await db.batch(statements)

  const row = await db
    .prepare(
      `SELECT id, receipt_code, body, name, reply_to, status, label, starred, created_at, delivered_at, read_at
       FROM mail_notes WHERE id = ?`,
    )
    .bind(id)
    .first<InboxRow>()
  return row ? toInboxNote(row) : null
}

/** Delete one note for good; returns false if the id is unknown. */
export async function deleteInboxNote(db: D1Database, id: string): Promise<boolean> {
  const { meta } = await db.prepare('DELETE FROM mail_notes WHERE id = ?').bind(id).run()
  return (meta.changes ?? 0) > 0
}

/** D1 error when the 0009 migration (starred column) has not been applied yet. */
export function isMissingStarredColumn(err: unknown): boolean {
  return err instanceof Error && /no such column:? starred|has no column named starred/i.test(err.message)
}

function toInboxNote(row: InboxRow): InboxNote {
  return { ...row, starred: Boolean(row.starred) }
}
