import { MAIL_FIELD_LIMITS } from '../../../src/lib/mailFieldLimits'

export const MAIL_LIMITS = {
  ...MAIL_FIELD_LIMITS,
  MIN_ELAPSED_MS: 3000,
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
  | { kind: 'drop' }
  | { kind: 'invalid'; message: string }

const TAB = 0x09
const NEWLINE = 0x0a
const LAST_C0_CONTROL = 0x1f
const DELETE = 0x7f

function isStrippedControl(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0
  if (code === TAB || code === NEWLINE) return false
  return code <= LAST_C0_CONTROL || code === DELETE
}
const LINK = /\bhttps?:\/\/|\bwww\./gi

function charLength(s: string): number {
  return [...s].length
}

function cleanText(raw: string, singleLine: boolean): string {
  let s = [...raw.replace(/\r\n?/g, '\n')].filter((ch) => !isStrippedControl(ch)).join('')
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

const RECEIPT_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function newReceiptCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  return 'MR-' + Array.from(bytes, (b) => RECEIPT_ALPHABET[b & 31]).join('')
}
