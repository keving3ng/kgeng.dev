/**
 * Auth for the routes Bullpen (Leon) may call: PUT /api/cms/posts/<slug> and
 * PUT /api/cms/bullpen-snapshot.
 *
 * Bullpen holds BULLPEN_PUBLISH_SECRET, not Kevin's ADMIN_SECRET. The two are deliberately
 * separate: the publish secret is accepted nowhere else (no admin UI login), Kevin's admin
 * secret is not accepted here, and this route has its own rate-limit bucket so Bullpen traffic
 * and Kevin's login attempts never throttle each other.
 */
import { checkRateLimit, errorResponse, logger } from '../_shared'
import { TripsEnv, getTripCorsHeaders, timingSafeEqual } from '../trips/_helpers'

export interface CmsPublishEnv extends TripsEnv {
  BULLPEN_PUBLISH_SECRET?: string
}

/**
 * Rate-limit bucket names for the Bullpen routes; distinct from the per-URL buckets the admin
 * routes use, so Bullpen traffic never throttles Kevin's login (or the other way round).
 */
export const PUBLISH_RATE_LIMIT_BUCKETS = {
  posts: 'cms-bullpen-publish',
  snapshot: 'cms-bullpen-snapshot',
  world: 'cms-output-world',
} as const

export type PublishRoute = keyof typeof PUBLISH_RATE_LIMIT_BUCKETS

function readBearerToken(request: Request): string {
  const authHeader = request.headers.get('Authorization') ?? ''
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
}

function verifyPublishSecret(
  request: Request,
  env: CmsPublishEnv,
  corsHeaders: Record<string, string>,
  endpoint: string,
): Response | null {
  const secret = env.BULLPEN_PUBLISH_SECRET
  if (!secret) {
    logger.warn('BULLPEN_PUBLISH_SECRET not configured', { endpoint })
    return errorResponse(503, 'publishing is not configured', corsHeaders)
  }
  if (env.ADMIN_SECRET && timingSafeEqual(secret, env.ADMIN_SECRET)) {
    logger.error('BULLPEN_PUBLISH_SECRET equals ADMIN_SECRET; refusing to publish', { endpoint })
    return errorResponse(503, 'publishing is misconfigured', corsHeaders)
  }

  const token = readBearerToken(request)
  if (!token || !timingSafeEqual(token, secret)) {
    return errorResponse(401, 'invalid publish secret', corsHeaders)
  }
  return null
}

type PublishGuardResult =
  | { corsHeaders: Record<string, string>; error: Response }
  | { corsHeaders: Record<string, string>; error?: undefined; db: D1Database }

/** Rate limit, publish-secret auth and DB check for a Bullpen route. */
export async function guardPublishRequest(
  request: Request,
  env: CmsPublishEnv,
  route: PublishRoute,
): Promise<PublishGuardResult> {
  const corsHeaders = getTripCorsHeaders(request)
  const endpoint = new URL(request.url).pathname

  const rateLimit = await checkRateLimit(request, PUBLISH_RATE_LIMIT_BUCKETS[route])
  if (!rateLimit.allowed) {
    return { corsHeaders, error: errorResponse(429, 'rate limit exceeded', corsHeaders) }
  }

  const authError = verifyPublishSecret(request, env, corsHeaders, endpoint)
  if (authError) return { corsHeaders, error: authError }

  const db = env.DB
  if (!db) {
    logger.warn('D1 DB binding not configured', { endpoint })
    return { corsHeaders, error: errorResponse(503, 'database not configured', corsHeaders) }
  }

  return { corsHeaders, db }
}
