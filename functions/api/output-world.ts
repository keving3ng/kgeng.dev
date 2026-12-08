import { errorResponse, guardPublicRead, jsonResponse, logger, publicCacheControl } from './_shared'
import { toPublicWorld } from '../../src/lib/outputWorld/publicWorld'
import { loadTiles, loadUpdatedAt } from './output-world/_store'

/**
 * GET /api/output-world — public. Returns `{ world }`: one tile per shipped change with its approved
 * project key (or null) and ship day, plus totals and streaks. `world` is null until the map has tiles.
 */

interface Env {
  DB?: D1Database
}

const CACHE_SECONDS = 60
/** Ship days are calendar days in Kevin's time zone, so "today" is too. */
const SITE_TIME_ZONE = 'America/Toronto'

function todayInSiteZone(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SITE_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const { corsHeaders, isLocalDev, error } = await guardPublicRead(request, 'output-world')
  if (error) return error
  if (!env.DB) return errorResponse(503, 'database not configured', corsHeaders)

  try {
    const tiles = await loadTiles(env.DB)
    const world = tiles.length === 0 ? null : toPublicWorld(tiles, todayInSiteZone(new Date()), await loadUpdatedAt(env.DB))
    return jsonResponse({ world }, 200, { 'Cache-Control': publicCacheControl(isLocalDev, CACHE_SECONDS), ...corsHeaders })
  } catch (err) {
    logger.error('Failed to read output world', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to read world', corsHeaders)
  }
}
