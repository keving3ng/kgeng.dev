/**
 * Mail room note validation (SITE-47, plan in docs/mail-room.md §3).
 *
 * Notes are private, untrusted plain text from visitors. They are stored raw (control characters
 * removed) and must be escaped wherever they are rendered; nothing here ever interprets them.
 */

export const MAIL_LIMITS = {
  BODY_MAX: 2000,
  NAME_MAX: 80,
  REPLY_TO_MAX: 200,
  MAX_LINKS: 3,
  /** Sends faster than this after the form opened are treated as bots and silently dropped. */
  MIN_ELAPSED_MS: 3000,
  /** Raw request body cap; generous next to the field limits. */
  MAX_REQUEST_BYTES: 16_384,
} as const

export interface MailNoteInput {
  body: string
  name: string | null
  replyTo: string | null
  turnstileToken: string
}

export type ParsedMailRequest =
  | { kind: 'note'; note: MailNoteInput }
  /** Honeypot filled or sent too fast: answer like a success, store nothing. */
  | { kind: 'drop' }
  | { kind: 'invalid'; message: string }

// C0 controls and DEL, except tab and newline (and \r, normalised below).
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F]/g // eslint-disable-line no-control-regex
const LINK = /\bhttps?:\/\/|\bwww\./gi

function charLength(s: string): number {
  return [...s].length
}

function cleanText(raw: string, singleLine: boolean): string {
  let s = raw.replace(/\r\n?/g, '\n').replace(CONTROL_CHARS, '')
  if (singleLine) s = s.replace(/[\n\t]+/g, ' ')
  return s.trim()
}

function optionalField(
  raw: unknown,
  field: string,
  max: number,
): { ok: true; value: string | null } | { ok: false; message: string } {
  if (raw === undefined || raw === null) return { ok: true, value: null }
  if (typeof raw !== 'string') return { ok: false, message: `${field} must be a string` }
  const value = cleanText(raw, true)
  if (charLength(value) > max) return { ok: false, message: `${field} must be at most ${max} characters` }
  return { ok: true, value: value || null }
}

/** Validate a decoded POST /api/mail body. */
export function parseMailRequest(raw: unknown): ParsedMailRequest {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { kind: 'invalid', message: 'body must be a json object' }
  }
  const r = raw as Record<string, unknown>

  if (typeof r.elapsed_ms !== 'number' || !Number.isFinite(r.elapsed_ms)) {
    return { kind: 'invalid', message: 'elapsed_ms must be a number' }
  }
  const honeypot = typeof r.website === 'string' ? r.website.trim() : r.website
  if (honeypot || r.elapsed_ms < MAIL_LIMITS.MIN_ELAPSED_MS) return { kind: 'drop' }

  if (typeof r.body !== 'string') return { kind: 'invalid', message: 'body must be a string' }
  const body = cleanText(r.body, false)
  if (!body) return { kind: 'invalid', message: 'note must not be empty' }
  if (charLength(body) > MAIL_LIMITS.BODY_MAX) {
    return { kind: 'invalid', message: `note must be at most ${MAIL_LIMITS.BODY_MAX} characters` }
  }

  const name = optionalField(r.name, 'name', MAIL_LIMITS.NAME_MAX)
  if (!name.ok) return { kind: 'invalid', message: name.message }
  const replyTo = optionalField(r.reply_to, 'reply_to', MAIL_LIMITS.REPLY_TO_MAX)
  if (!replyTo.ok) return { kind: 'invalid', message: replyTo.message }

  const links = [body, name.value, replyTo.value].join('\n').match(LINK)?.length ?? 0
  if (links > MAIL_LIMITS.MAX_LINKS) {
    return { kind: 'invalid', message: `note must contain at most ${MAIL_LIMITS.MAX_LINKS} links` }
  }

  if (typeof r.turnstile_token !== 'string' || !r.turnstile_token) {
    return { kind: 'invalid', message: 'turnstile_token is required' }
  }

  return {
    kind: 'note',
    note: { body, name: name.value, replyTo: replyTo.value, turnstileToken: r.turnstile_token },
  }
}

const RECEIPT_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ' // 32 symbols, no 0/O/1/I

/** Short receipt code shown to the visitor, e.g. `MR-7Q3F`. */
export function newReceiptCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  return 'MR-' + Array.from(bytes, (b) => RECEIPT_ALPHABET[b & 31]).join('')
}
