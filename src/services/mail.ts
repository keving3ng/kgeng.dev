import { apiFetch, apiJson } from './api'

export interface MailNoteRequest {
  body: string
  name?: string
  reply_to?: string
  website: string
  elapsed_ms: number
  turnstile_token: string
}

export function sendMailNote(note: MailNoteRequest): Promise<{ receipt: string }> {
  return apiJson('/mail', 'failed to send note; please try again', { method: 'POST', json: note })
}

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

export interface InboxList {
  notes: InboxNote[]
  older_omitted: boolean
}

export function getInboxNotes(token: string): Promise<InboxList> {
  return apiJson('/cms/inbox', 'failed to load notes', { token })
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
