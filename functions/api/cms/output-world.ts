import { errorResponse, jsonResponse, logger } from '../_shared'
import { parseOutputWorldFeed } from '../../../src/lib/outputWorld/feed'
import { placeNewTiles } from '../../../src/lib/outputWorld/layout'
import { addTiles, loadTiles } from '../output-world/_store'
import { handleOptions } from '../trips/_helpers'
import { CmsPublishEnv, guardPublishRequest } from './_publishAuth'

/**
 * POST /api/cms/output-world — Bullpen sends the public shipped-change feed.
 * Auth: `Authorization: Bearer <BULLPEN_PUBLISH_SECRET>`, same as the other Bullpen routes.
 * Body: `{ version: 1, generated_at, changes: [{ project, day }] }` (see src/lib/outputWorld/feed.ts).
 * Send the whole history each time: changes that already have a tile are skipped, new ones add tiles,
 * and a placed tile never moves or goes away. Unknown fields and unapproved project keys are rejected.
 * 200 stored, 400 invalid, 401 bad secret, 413 too large, 503 secret unset.
 */

const MAX_BODY_BYTES = 262_144

export const onRequestOptions = handleOptions

export const onRequestPost: PagesFunction<CmsPublishEnv> = async ({ request, env }) => {
  const guard = await guardPublishRequest(request, env, 'world')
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

  const parsed = parseOutputWorldFeed(raw)
  if (!parsed.ok) return errorResponse(400, parsed.message, corsHeaders)

  try {
    const stored = await loadTiles(db)
    const added = placeNewTiles(stored, parsed.feed.changes)
    if (added.length > 0) await addTiles(db, added, new Date().toISOString())
    return jsonResponse({ ok: true, added: added.length, total: stored.length + added.length }, 200, corsHeaders)
  } catch (err) {
    logger.error('Failed to store output world feed', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to store feed', corsHeaders)
  }
}
