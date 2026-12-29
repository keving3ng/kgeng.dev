import type { MailLabel } from './_store'

const DAY_MS = 86_400_000

export const MAIL_INBOX_LIMITS = {
  RETENTION_DAYS: 180,
  MAX_LIST: 500,
} as const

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

export interface InboxList {
  notes: InboxNote[]
  older_omitted: boolean
}

export async function listInboxNotes(db: D1Database): Promise<InboxList> {
  const { results } = await db
    .prepare(
      `SELECT id, receipt_code, body, name, reply_to, status, label, starred, created_at, delivered_at, read_at,
              (SELECT COUNT(*) FROM mail_notes) AS total
       FROM mail_notes
       WHERE starred = 1 OR id IN (SELECT id FROM mail_notes ORDER BY created_at DESC, id DESC LIMIT ?)
       ORDER BY created_at DESC, id DESC`,
    )
    .bind(MAIL_INBOX_LIMITS.MAX_LIST)
    .all<InboxRow & { total: number }>()
  const listed = results.map(({ total, ...row }) => ({ total, note: toInboxNote(row) }))
  return { notes: listed.map(({ note }) => note), older_omitted: listed.some(({ total }) => total > listed.length) }
}

export interface InboxUpdate {
  starred?: boolean
  read?: true
  archived?: boolean
}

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

export async function deleteInboxNote(db: D1Database, id: string): Promise<boolean> {
  const { meta } = await db.prepare('DELETE FROM mail_notes WHERE id = ?').bind(id).run()
  return (meta.changes ?? 0) > 0
}

export function isMissingStarredColumn(err: unknown): boolean {
  return err instanceof Error && /no such column:? starred|has no column named starred/i.test(err.message)
}

function toInboxNote(row: InboxRow): InboxNote {
  return { ...row, starred: Boolean(row.starred) }
}
