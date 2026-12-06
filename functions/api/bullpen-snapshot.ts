import { errorResponse, guardPublicRead, jsonResponse, logger } from './_shared'
import { loadBullpenSnapshot } from './bullpen/_snapshotStore'

/**
 * GET /api/bullpen-snapshot — public. Returns `{ snapshot, receivedAt }`, both null until Bullpen
 * pushes its first snapshot (the /bullpen page then shows a placeholder).
 */

interface Env {
  DB?: D1Database
}

const CACHE_SECONDS = 30

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const { corsHeaders, error } = await guardPublicRead(request, 'bullpen-snapshot')
  if (error) return error
  if (!env.DB) return errorResponse(503, 'database not configured', corsHeaders)

  try {
    const stored = await loadBullpenSnapshot(env.DB)
    return jsonResponse({ snapshot: stored?.snapshot ?? null, receivedAt: stored?.receivedAt ?? null }, 200, {
      'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
      ...corsHeaders,
    })
  } catch (err) {
    logger.error('Failed to read bullpen snapshot', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to read snapshot', corsHeaders)
  }
}
