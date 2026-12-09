import { errorResponse, jsonResponse, logger } from '../../_shared'
import { deleteInboxNote, isMissingStarredColumn, updateInboxNote, type InboxUpdate } from '../../mail/_inbox'
import { TripsEnv, guardRequest, handleOptions } from '../../trips/_helpers'

/**
 * PATCH, DELETE /api/cms/inbox/<id> — Kevin manages one mail room note (SITE-50).
 * Auth: `Authorization: Bearer <ADMIN_SECRET>` (Bullpen secrets are rejected).
 * PATCH body: `{ starred?: boolean, read?: true, archived?: boolean }` (at least one) →
 * 200 { note }. `read` sets `read_at` once and status `read`; `archived: true` → status
 * `archived`; `archived: false` moves an archived note back to the inbox as read.
 * DELETE removes the note for good → 200 { ok: true }. 400 bad body · 401 · 404 unknown id.
 */

const MAX_BODY_BYTES = 1024

export const onRequestOptions = handleOptions

function parseUpdate(raw: unknown): InboxUpdate | string {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return 'body must be a json object'
  const update: InboxUpdate = {}
  for (const [key, value] of Object.entries(raw)) {
    if (key === 'starred' && typeof value === 'boolean') update.starred = value
    else if (key === 'read' && value === true) update.read = true
    else if (key === 'archived' && typeof value === 'boolean') update.archived = value
    else return 'allowed fields: starred (boolean), read (true), archived (boolean)'
  }
  return Object.keys(update).length > 0 ? update : 'nothing to update'
}

function noteId(params: Record<string, unknown>): string {
  const id = typeof params.id === 'string' ? params.id : ''
  return id.length > 0 && id.length <= 64 ? id : ''
}

export const onRequestPatch: PagesFunction<TripsEnv, 'id'> = async ({ request, env, params }) => {
  const guard = await guardRequest(request, env, { requireAuth: true })
  const headers = { ...guard.corsHeaders, 'Cache-Control': 'no-store' }
  if (guard.error) return guard.error

  const id = noteId(params)
  if (!id) return errorResponse(404, 'note not found', headers)

  const text = await request.text()
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return errorResponse(413, 'body is too large', headers)
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return errorResponse(400, 'body must be valid json', headers)
  }
  const update = parseUpdate(raw)
  if (typeof update === 'string') return errorResponse(400, update, headers)

  try {
    const note = await updateInboxNote(env.DB!, id, update, new Date())
    if (!note) return errorResponse(404, 'note not found', headers)
    return jsonResponse({ note }, 200, headers)
  } catch (err) {
    if (isMissingStarredColumn(err)) {
      return errorResponse(503, 'the mail inbox needs a database update (migration 0009)', headers)
    }
    logger.error('Failed to update mail note', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to update note', headers)
  }
}

export const onRequestDelete: PagesFunction<TripsEnv, 'id'> = async ({ request, env, params }) => {
  const guard = await guardRequest(request, env, { requireAuth: true })
  const headers = { ...guard.corsHeaders, 'Cache-Control': 'no-store' }
  if (guard.error) return guard.error

  const id = noteId(params)
  if (!id) return errorResponse(404, 'note not found', headers)

  try {
    if (!(await deleteInboxNote(env.DB!, id))) return errorResponse(404, 'note not found', headers)
    logger.info('mail note deleted by kevin', { endpoint: '/api/cms/inbox/[id]' })
    return jsonResponse({ ok: true }, 200, headers)
  } catch (err) {
    logger.error('Failed to delete mail note', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to delete note', headers)
  }
}
