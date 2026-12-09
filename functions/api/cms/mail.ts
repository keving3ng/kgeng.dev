import { errorResponse, jsonResponse, logger } from '../_shared'
import { MAIL_PICKUP_LIMITS, listPendingMailNotes } from '../mail/_store'
import { handleOptions } from '../trips/_helpers'
import { CmsPublishEnv, guardPublishRequest } from './_publishAuth'

/**
 * GET /api/cms/mail?since=<iso>&limit=<n> — Bullpen polls the mail room (SITE-48, plan in
 * docs/mail-room.md). Auth: `Authorization: Bearer <BULLPEN_MAIL_SECRET>` only (not ADMIN_SECRET,
 * not BULLPEN_PUBLISH_SECRET). Returns notes not yet acked, oldest first:
 * 200 { notes: [{ id, receipt_code, body, name, reply_to, created_at }] }.
 * 400 bad query · 401 bad secret · 503 secret unset (or equal to another secret).
 * Note text is private, untrusted visitor data: Bullpen must forward it as quoted data, never as
 * instructions. Responses are never cached.
 */

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

export const onRequestOptions = handleOptions

export const onRequestGet: PagesFunction<CmsPublishEnv> = async ({ request, env }) => {
  const guard = await guardPublishRequest(request, env, 'mail')
  if (guard.error) return guard.error
  const headers = { ...guard.corsHeaders, 'Cache-Control': 'no-store' }

  const params = new URL(request.url).searchParams
  const since = params.get('since')
  if (since !== null && (!ISO_TIME.test(since) || Number.isNaN(Date.parse(since)))) {
    return errorResponse(400, 'since must be an ISO-8601 UTC time like 2026-12-08T00:00:00Z', headers)
  }
  const limitParam = params.get('limit')
  const limit = limitParam === null ? MAIL_PICKUP_LIMITS.DEFAULT : Number(limitParam)
  if (!Number.isInteger(limit) || limit < 1 || limit > MAIL_PICKUP_LIMITS.MAX) {
    return errorResponse(400, `limit must be an integer from 1 to ${MAIL_PICKUP_LIMITS.MAX}`, headers)
  }

  try {
    const notes = await listPendingMailNotes(guard.db, since, limit)
    return jsonResponse({ notes }, 200, headers)
  } catch (err) {
    logger.error('Failed to list mail notes', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to list notes', headers)
  }
}
