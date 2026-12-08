import { apiJson } from './api'

/** Fields the mail room form sends to `POST /api/mail` (see functions/api/mail.ts). */
export interface MailNoteRequest {
  body: string
  name?: string
  reply_to?: string
  /** Honeypot: hidden from people, must stay empty. */
  website: string
  /** Milliseconds between the form opening and the send. */
  elapsed_ms: number
  turnstile_token: string
}

export function sendMailNote(note: MailNoteRequest): Promise<{ receipt: string }> {
  return apiJson('/mail', 'failed to send note; please try again', { method: 'POST', json: note })
}
