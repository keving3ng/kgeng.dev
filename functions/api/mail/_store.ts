/**
 * Mail room storage and abuse limits in D1 (SITE-47, docs/mail-room.md §3).
 * Times are ISO-8601 UTC strings, so string comparison orders them.
 */
import type { MailNoteInput } from './_note'
import { newReceiptCode } from './_note'

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

export const MAIL_RATE_LIMITS = {
  PER_IP_HOUR: 3,
  PER_IP_DAY: 10,
  SITE_DAY: 200,
  IP_HASH_RETENTION_DAYS: 30,
} as const

/** Salted SHA-256 of the sender IP; the raw IP is never stored. */
export async function hashIp(ip: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}\n${ip}`))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export type MailLimitResult = 'ok' | 'ip' | 'site'

/** Rolling-window limits: per IP hash (hour and day) and site-wide (day). */
export async function checkMailLimits(db: D1Database, ipHash: string, now: Date): Promise<MailLimitResult> {
  const dayAgo = new Date(now.getTime() - DAY_MS).toISOString()
  const hourAgo = new Date(now.getTime() - HOUR_MS).toISOString()

  const site = await db
    .prepare('SELECT COUNT(*) AS n FROM mail_notes WHERE created_at > ?')
    .bind(dayAgo)
    .first<{ n: number }>()
  if ((site?.n ?? 0) >= MAIL_RATE_LIMITS.SITE_DAY) return 'site'

  const ip = await db
    .prepare(
      'SELECT COUNT(*) AS day, COALESCE(SUM(created_at > ?), 0) AS hour FROM mail_notes WHERE ip_hash = ? AND created_at > ?',
    )
    .bind(hourAgo, ipHash, dayAgo)
    .first<{ day: number; hour: number }>()
  if ((ip?.hour ?? 0) >= MAIL_RATE_LIMITS.PER_IP_HOUR) return 'ip'
  if ((ip?.day ?? 0) >= MAIL_RATE_LIMITS.PER_IP_DAY) return 'ip'
  return 'ok'
}

/** Store a note with a fresh unique receipt code; returns the code. */
export async function insertMailNote(
  db: D1Database,
  note: Omit<MailNoteInput, 'turnstileToken'>,
  ipHash: string,
  now: Date,
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const receiptCode = newReceiptCode()
    const { meta } = await db
      .prepare(
        `INSERT INTO mail_notes (id, receipt_code, body, name, reply_to, ip_hash, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'received', ?)
         ON CONFLICT(receipt_code) DO NOTHING`,
      )
      .bind(crypto.randomUUID(), receiptCode, note.body, note.name, note.replyTo, ipHash, now.toISOString())
      .run()
    if (meta.changes === 1) return receiptCode
  }
  throw new Error('could not allocate a unique receipt code')
}

/** Forget IP hashes older than the retention window (plan: 30 days). */
export async function forgetOldIpHashes(db: D1Database, now: Date): Promise<void> {
  const cutoff = new Date(now.getTime() - MAIL_RATE_LIMITS.IP_HASH_RETENTION_DAYS * DAY_MS).toISOString()
  await db.prepare('UPDATE mail_notes SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < ?').bind(cutoff).run()
}

/** A note as Bullpen picks it up. Never includes the IP hash. Text is untrusted visitor data. */
export interface PendingMailNote {
  id: string
  receipt_code: string
  body: string
  name: string | null
  reply_to: string | null
  created_at: string
}

export const MAIL_PICKUP_LIMITS = { DEFAULT: 50, MAX: 100 } as const

/**
 * Notes waiting for Bullpen (status `received`), oldest first. `since` (ISO time) skips notes
 * created at or before it; a note stays pending until it is acked, whatever `since` says.
 */
export async function listPendingMailNotes(db: D1Database, since: string | null, limit: number): Promise<PendingMailNote[]> {
  const { results } = await db
    .prepare(
      `SELECT id, receipt_code, body, name, reply_to, created_at FROM mail_notes
       WHERE status = 'received' AND created_at > ?
       ORDER BY created_at, id LIMIT ?`,
    )
    .bind(since ?? '', limit)
    .all<PendingMailNote>()
  return results ?? []
}

export type MailLabel = 'ok' | 'spam' | 'abusive'
export type AckResult = { found: false } | { found: true; status: string; label: MailLabel | null; delivered_at: string | null }

/**
 * Bullpen is done with a note. Label `ok` (the default) means Leon carried it to Kevin:
 * status `delivered`. `spam` / `abusive` means it was not forwarded: status `picked_up`, so it
 * only shows in the CMS inbox. Only a `received` note changes; acking again is a no-op.
 */
export async function ackMailNote(db: D1Database, id: string, label: MailLabel, now: Date): Promise<AckResult> {
  const delivered = label === 'ok'
  await db
    .prepare(
      `UPDATE mail_notes SET status = ?, label = ?, delivered_at = ?
       WHERE id = ? AND status = 'received'`,
    )
    .bind(delivered ? 'delivered' : 'picked_up', label, delivered ? now.toISOString() : null, id)
    .run()
  const row = await db
    .prepare('SELECT status, label, delivered_at FROM mail_notes WHERE id = ?')
    .bind(id)
    .first<{ status: string; label: MailLabel | null; delivered_at: string | null }>()
  return row ? { found: true, ...row } : { found: false }
}
