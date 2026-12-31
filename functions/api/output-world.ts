import { errorResponse, guardPublicRead, jsonResponse, logger, publicCacheControl, todayInSiteZone } from './_shared'
import { toPublicWorld } from '../../src/lib/outputWorld/publicWorld'
import { loadTiles, loadUpdatedAt } from './output-world/_store'

interface Env {
  DB?: D1Database
}

const CACHE_SECONDS = 60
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
