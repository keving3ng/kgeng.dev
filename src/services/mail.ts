import { apiFetch, apiJson } from './api'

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

/** A mail room note as Kevin sees it in the CMS inbox (`GET /api/cms/inbox`). Text is untrusted. */
export interface InboxNote {
  id: string
  receipt_code: string
  body: string
  name: string | null
  reply_to: string | null
  status: 'received' | 'picked_up' | 'delivered' | 'read' | 'archived'
  label: 'ok' | 'spam' | 'abusive' | null
  starred: boolean
  created_at: string
  delivered_at: string | null
  read_at: string | null
}

export interface InboxUpdate {
  starred?: boolean
  read?: true
  archived?: boolean
}

export async function getInboxNotes(token: string): Promise<InboxNote[]> {
  const { notes } = await apiJson<{ notes: InboxNote[] }>('/cms/inbox', 'failed to load notes', { token })
  return notes
}

export async function updateInboxNote(token: string, id: string, update: InboxUpdate): Promise<InboxNote> {
  const { note } = await apiJson<{ note: InboxNote }>(`/cms/inbox/${encodeURIComponent(id)}`, 'failed to update note', {
    method: 'PATCH',
    token,
    json: update,
  })
  return note
}

export async function deleteInboxNote(token: string, id: string): Promise<void> {
  await apiFetch(`/cms/inbox/${encodeURIComponent(id)}`, 'failed to delete note', { method: 'DELETE', token })
}
