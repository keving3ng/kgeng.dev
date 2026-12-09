import { errorResponse, jsonResponse, logger } from '../../../_shared'
import { ackMailNote, type MailLabel } from '../../../mail/_store'
import { handleOptions } from '../../../trips/_helpers'
import { CmsPublishEnv, guardPublishRequest } from '../../_publishAuth'

/**
 * POST /api/cms/mail/<id>/ack — Bullpen marks a note as handled (SITE-48, docs/mail-room.md).
 * Auth: `Authorization: Bearer <BULLPEN_MAIL_SECRET>`, same as GET /api/cms/mail.
 * Body (optional): `{ label?: 'ok' | 'spam' | 'abusive' }`, default `ok`.
 * `ok` → status `delivered` (Leon carried it to Kevin); `spam`/`abusive` → status `picked_up`
 * (not forwarded, CMS inbox only). Only a `received` note changes; acking again returns the
 * current state unchanged, so retries are safe.
 * 200 { id, status, label, delivered_at } · 400 bad body · 401 bad secret · 404 unknown id.
 */

const LABELS: readonly MailLabel[] = ['ok', 'spam', 'abusive']
const MAX_BODY_BYTES = 1024

export const onRequestOptions = handleOptions

export const onRequestPost: PagesFunction<CmsPublishEnv, 'id'> = async ({ request, env, params }) => {
  const guard = await guardPublishRequest(request, env, 'mail')
  if (guard.error) return guard.error
  const headers = { ...guard.corsHeaders, 'Cache-Control': 'no-store' }

  const id = typeof params.id === 'string' ? params.id : ''
  if (!id || id.length > 64) return errorResponse(404, 'note not found', headers)

  const text = await request.text()
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return errorResponse(413, 'body is too large', headers)
  let label: MailLabel = 'ok'
  if (text.trim()) {
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch {
      return errorResponse(400, 'body must be valid json', headers)
    }
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return errorResponse(400, 'body must be a json object', headers)
    }
    const given = (raw as Record<string, unknown>).label
    if (given !== undefined) {
      if (!LABELS.includes(given as MailLabel)) return errorResponse(400, 'label must be ok, spam or abusive', headers)
      label = given as MailLabel
    }
  }

  try {
    const result = await ackMailNote(guard.db, id, label, new Date())
    if (!result.found) return errorResponse(404, 'note not found', headers)
    const { status, label: storedLabel, delivered_at } = result
    logger.info('mail note acked', { endpoint: '/api/cms/mail/[id]/ack', status })
    return jsonResponse({ id, status, label: storedLabel, delivered_at }, 200, headers)
  } catch (err) {
    logger.error('Failed to ack mail note', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to ack note', headers)
  }
}
