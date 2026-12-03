/**
 * Auth for PUT /api/cms/posts/<slug>, the only route Bullpen (Leon) may call.
 *
 * Bullpen holds BULLPEN_PUBLISH_SECRET, not Kevin's ADMIN_SECRET. The two are deliberately
 * separate: the publish secret is accepted nowhere else (no admin UI login), Kevin's admin
 * secret is not accepted here, and this route has its own rate-limit bucket so Bullpen traffic
 * and Kevin's login attempts never throttle each other.
 */
import { checkRateLimit, errorResponse, logger } from '../../_shared'
import { TripsEnv, getTripCorsHeaders, timingSafeEqual } from '../../trips/_helpers'

export interface CmsPublishEnv extends TripsEnv {
  BULLPEN_PUBLISH_SECRET?: string
}

/** Rate-limit bucket name; distinct from the per-URL buckets the admin routes use. */
const PUBLISH_RATE_LIMIT_BUCKET = 'cms-bullpen-publish'

function readBearerToken(request: Request): string {
  const authHeader = request.headers.get('Authorization') ?? ''
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
}

function verifyPublishSecret(
  request: Request,
  env: CmsPublishEnv,
  corsHeaders: Record<string, string>,
): Response | null {
  const secret = env.BULLPEN_PUBLISH_SECRET
  if (!secret) {
    logger.warn('BULLPEN_PUBLISH_SECRET not configured', { endpoint: 'cms/posts/slug' })
    return errorResponse(503, 'publishing is not configured', corsHeaders)
  }
  if (env.ADMIN_SECRET && timingSafeEqual(secret, env.ADMIN_SECRET)) {
    logger.error('BULLPEN_PUBLISH_SECRET equals ADMIN_SECRET; refusing to publish', { endpoint: 'cms/posts/slug' })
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

/** Rate limit, publish-secret auth and DB check for the bullpen publish route. */
export async function guardPublishRequest(
  request: Request,
  env: CmsPublishEnv,
): Promise<PublishGuardResult> {
  const corsHeaders = getTripCorsHeaders(request)

  const rateLimit = await checkRateLimit(request, PUBLISH_RATE_LIMIT_BUCKET)
  if (!rateLimit.allowed) {
    return { corsHeaders, error: errorResponse(429, 'rate limit exceeded', corsHeaders) }
  }

  const authError = verifyPublishSecret(request, env, corsHeaders)
  if (authError) return { corsHeaders, error: authError }

  const db = env.DB
  if (!db) {
    logger.warn('D1 DB binding not configured', { endpoint: 'cms/posts/slug' })
    return { corsHeaders, error: errorResponse(503, 'posts database not configured', corsHeaders) }
  }

  return { corsHeaders, db }
}
