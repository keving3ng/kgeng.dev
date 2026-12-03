import { checkRateLimit, errorResponse, getCorsHeaders, isLocalDevelopment, logger, rateLimitResponse } from './_shared'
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
  const corsHeaders = getCorsHeaders(request.headers.get('Origin'))
  if (!env.DB) return errorResponse(503, 'database not configured', corsHeaders)

  if (!isLocalDevelopment(new URL(request.url))) {
    const { allowed } = await checkRateLimit(request, 'bullpen-snapshot')
    if (!allowed) return rateLimitResponse(corsHeaders)
  }

  try {
    const stored = await loadBullpenSnapshot(env.DB)
    return new Response(
      JSON.stringify({ snapshot: stored?.snapshot ?? null, receivedAt: stored?.receivedAt ?? null }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
          ...corsHeaders,
        },
      },
    )
  } catch (err) {
    logger.error('Failed to read bullpen snapshot', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to read snapshot', corsHeaders)
  }
}
