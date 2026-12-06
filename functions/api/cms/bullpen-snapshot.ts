import { errorResponse, jsonResponse, logger } from '../_shared'
import { parseBullpenSnapshot } from '../bullpen/_snapshotSchema'
import { saveBullpenSnapshot } from '../bullpen/_snapshotStore'
import { handleOptions } from '../trips/_helpers'
import { CmsPublishEnv, guardPublishRequest } from './_publishAuth'

/**
 * PUT /api/cms/bullpen-snapshot — Bullpen pushes the public office snapshot (BULLPEN-29).
 * Auth: `Authorization: Bearer <BULLPEN_PUBLISH_SECRET>`, same as PUT /api/cms/posts/<slug>.
 * Body: see functions/api/bullpen/_snapshotSchema.ts; schema version 1, unknown keys are rejected.
 * 200 stored, 400 invalid, 401 bad secret, 413 too large, 503 secret unset.
 */

const MAX_BODY_BYTES = 16_384

export const onRequestOptions: PagesFunction<CmsPublishEnv> = async ({ request }) => {
  return handleOptions(request)
}

export const onRequestPut: PagesFunction<CmsPublishEnv> = async ({ request, env }) => {
  const guard = await guardPublishRequest(request, env, 'snapshot')
  if (guard.error) return guard.error
  const { corsHeaders, db } = guard

  const text = await request.text()
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return errorResponse(413, `body must be at most ${MAX_BODY_BYTES} bytes`, corsHeaders)
  }

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return errorResponse(400, 'body must be valid json', corsHeaders)
  }

  const parsed = parseBullpenSnapshot(raw)
  if (!parsed.ok) return errorResponse(400, parsed.message, corsHeaders)

  const receivedAt = new Date().toISOString()
  try {
    await saveBullpenSnapshot(db, parsed.snapshot, receivedAt)
  } catch (err) {
    logger.error('Failed to store bullpen snapshot', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to store snapshot', corsHeaders)
  }

  return jsonResponse({ ok: true, receivedAt, agents: parsed.snapshot.agents.length }, 200, corsHeaders)
}
