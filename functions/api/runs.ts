import { errorResponse, guardPublicRead, jsonResponse, logger, publicCacheControl } from './_shared'
import { summarise } from '../../src/lib/runs/runLog'
import { loadRuns } from './runs/_store'

interface Env {
  DB?: D1Database
}

const CACHE_SECONDS = 300
const SITE_TIME_ZONE = 'America/Toronto'

function yearInSiteZone(now: Date): number {
  return Number(new Intl.DateTimeFormat('en-CA', { timeZone: SITE_TIME_ZONE, year: 'numeric' }).format(now))
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const { corsHeaders, isLocalDev, error } = await guardPublicRead(request, 'runs')
  if (error) return error
  if (!env.DB) return errorResponse(503, 'database not configured', corsHeaders)

  try {
    const stored = await loadRuns(env.DB)
    const runs = stored.length === 0 ? null : summarise(stored, yearInSiteZone(new Date()))
    return jsonResponse({ runs }, 200, { 'Cache-Control': publicCacheControl(isLocalDev, CACHE_SECONDS), ...corsHeaders })
  } catch (err) {
    logger.error('Failed to read runs', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to read runs', corsHeaders)
  }
}
