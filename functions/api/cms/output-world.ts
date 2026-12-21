import { errorResponse, jsonResponse, logger } from '../_shared'
import { parseOutputWorldFeed } from '../../../src/lib/outputWorld/feed'
import type { FeedChange } from '../../../src/lib/outputWorld/feed'
import { placeNewTiles } from '../../../src/lib/outputWorld/layout'
import { addTiles, loadTiles } from '../output-world/_store'
import { handleOptions } from '../trips/_helpers'
import { CmsPublishEnv, guardPublishRequest } from './_publishAuth'

const MAX_BODY_BYTES = 262_144
const MAX_STORE_ATTEMPTS = 3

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
    return jsonResponse({ ok: true, ...(await storeFeed(db, parsed.feed.changes)) }, 200, corsHeaders)
  } catch (err) {
    logger.error('Failed to store output world feed', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to store feed', corsHeaders)
  }
}

async function storeFeed(db: D1Database, changes: readonly FeedChange[]): Promise<{ added: number; total: number }> {
  for (let attempt = 1; ; attempt++) {
    const stored = await loadTiles(db)
    const added = placeNewTiles(stored, changes)
    try {
      if (added.length > 0) await addTiles(db, stored.length, added, new Date().toISOString())
      return { added: added.length, total: stored.length + added.length }
    } catch (err) {
      if (attempt >= MAX_STORE_ATTEMPTS) throw err
      logger.warn('Output world map changed while storing a feed; placing again', { attempt })
    }
  }
}
