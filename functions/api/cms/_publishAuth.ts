/**
 * Auth for the routes Bullpen (Leon) may call: PUT /api/cms/posts/<slug>,
 * PUT /api/cms/bullpen-snapshot (both BULLPEN_PUBLISH_SECRET) and the mail pickup routes
 * GET /api/cms/mail, POST /api/cms/mail/<id>/ack (BULLPEN_MAIL_SECRET).
 * Also the runs feed, POST /api/cms/runs (RUNS_FEED_SECRET), which botkit sends from Jonas.
 *
 * Bullpen holds these secrets, not Kevin's ADMIN_SECRET. They are deliberately separate:
 * each Bullpen secret is accepted only on its own routes (no admin UI login), Kevin's admin
 * secret is not accepted here, publishing and reading private mail are separate permissions,
 * and each route has its own rate-limit bucket so Bullpen traffic and Kevin's login attempts
 * never throttle each other.
 */
import { checkRateLimit, errorResponse, logger } from '../_shared'
import { TripsEnv, getTripCorsHeaders, timingSafeEqual } from '../trips/_helpers'

export interface CmsPublishEnv extends TripsEnv {
  BULLPEN_PUBLISH_SECRET?: string
  BULLPEN_MAIL_SECRET?: string
  RUNS_FEED_SECRET?: string
}

type BullpenSecretName = 'BULLPEN_PUBLISH_SECRET' | 'BULLPEN_MAIL_SECRET' | 'RUNS_FEED_SECRET'

interface BullpenRouteConfig {
  /** Rate-limit bucket, distinct from the per-URL buckets the admin routes use. */
  bucket: string
  /** The one secret this route accepts. */
  secret: BullpenSecretName
  /** Secrets that must differ from it; if equal, the route refuses to run (503). */
  mustDiffer: readonly (keyof CmsPublishEnv)[]
  /** Feature name used in 503 messages. */
  feature: string
}

export const BULLPEN_ROUTES = {
  posts: { bucket: 'cms-bullpen-publish', secret: 'BULLPEN_PUBLISH_SECRET', mustDiffer: ['ADMIN_SECRET'], feature: 'publishing' },
  snapshot: { bucket: 'cms-bullpen-snapshot', secret: 'BULLPEN_PUBLISH_SECRET', mustDiffer: ['ADMIN_SECRET'], feature: 'publishing' },
  world: { bucket: 'cms-output-world', secret: 'BULLPEN_PUBLISH_SECRET', mustDiffer: ['ADMIN_SECRET'], feature: 'publishing' },
  runs: {
    bucket: 'cms-runs',
    secret: 'RUNS_FEED_SECRET',
    mustDiffer: ['ADMIN_SECRET', 'BULLPEN_PUBLISH_SECRET', 'BULLPEN_MAIL_SECRET'],
    feature: 'the runs feed',
  },
  mail: {
    bucket: 'cms-bullpen-mail',
    secret: 'BULLPEN_MAIL_SECRET',
    mustDiffer: ['ADMIN_SECRET', 'BULLPEN_PUBLISH_SECRET'],
    feature: 'mail pickup',
  },
} as const satisfies Record<string, BullpenRouteConfig>

export type PublishRoute = keyof typeof BULLPEN_ROUTES

const INVALID_SECRET_MESSAGE: Record<BullpenSecretName, string> = {
  BULLPEN_PUBLISH_SECRET: 'invalid publish secret',
  BULLPEN_MAIL_SECRET: 'invalid mail secret',
  RUNS_FEED_SECRET: 'invalid runs feed secret',
}

function readBearerToken(request: Request): string {
  const authHeader = request.headers.get('Authorization') ?? ''
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
}

function verifyBullpenSecret(
  request: Request,
  env: CmsPublishEnv,
  route: BullpenRouteConfig,
  corsHeaders: Record<string, string>,
  endpoint: string,
): Response | null {
  const secret = env[route.secret]
  if (!secret) {
    logger.warn(`${route.secret} not configured`, { endpoint })
    return errorResponse(503, `${route.feature} is not configured`, corsHeaders)
  }
  for (const other of route.mustDiffer) {
    const otherValue = env[other]
    if (typeof otherValue === 'string' && otherValue && timingSafeEqual(secret, otherValue)) {
      logger.error(`${route.secret} equals ${other}; refusing`, { endpoint })
      return errorResponse(503, `${route.feature} is misconfigured`, corsHeaders)
    }
  }

  const token = readBearerToken(request)
  if (!token || !timingSafeEqual(token, secret)) {
    return errorResponse(401, INVALID_SECRET_MESSAGE[route.secret], corsHeaders)
  }
  return null
}

type PublishGuardResult =
  | { corsHeaders: Record<string, string>; error: Response }
  | { corsHeaders: Record<string, string>; error?: undefined; db: D1Database }

/** Rate limit, Bullpen-secret auth and DB check for a Bullpen route. */
export async function guardPublishRequest(
  request: Request,
  env: CmsPublishEnv,
  routeName: PublishRoute,
): Promise<PublishGuardResult> {
  const route: BullpenRouteConfig = BULLPEN_ROUTES[routeName]
  const corsHeaders = getTripCorsHeaders(request)
  const endpoint = new URL(request.url).pathname

  const rateLimit = await checkRateLimit(request, route.bucket)
  if (!rateLimit.allowed) {
    return { corsHeaders, error: errorResponse(429, 'rate limit exceeded', corsHeaders) }
  }

  const authError = verifyBullpenSecret(request, env, route, corsHeaders, endpoint)
  if (authError) return { corsHeaders, error: authError }

  const db = env.DB
  if (!db) {
    logger.warn('D1 DB binding not configured', { endpoint })
    return { corsHeaders, error: errorResponse(503, 'database not configured', corsHeaders) }
  }

  return { corsHeaders, db }
}
