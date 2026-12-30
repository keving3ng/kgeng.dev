import {
  getCorsHeaders,
  errorResponse,
  checkRateLimit,
  logger,
} from '../_shared'
import { claimAuthAttempt } from '../_authAttempts'
import { API_CONFIG } from '../config'

export interface TripsEnv {
  DB?: D1Database
  IMAGES?: R2Bucket
  ADMIN_SECRET?: string
}

export function getTripCorsHeaders(request: Request): Record<string, string> {
  return {
    ...getCorsHeaders(request.headers.get('Origin')),
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  }
}

export async function handleOptions({ request }: { request: Request }): Promise<Response> {
  return new Response(null, { status: 204, headers: getTripCorsHeaders(request) })
}

export function timingSafeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length)
  let diff = a.length ^ b.length
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0
    const cb = i < b.length ? b.charCodeAt(i) : 0
    diff |= ca ^ cb
  }
  return diff === 0
}

function readPasscode(request: Request): string {
  const authHeader = request.headers.get('Authorization') ?? ''
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
}

export function verifyAdmin(
  request: Request,
  env: TripsEnv,
  corsHeaders: Record<string, string>,
): Response | null {
  if (!env.ADMIN_SECRET) {
    logger.warn('ADMIN_SECRET not configured', { endpoint: new URL(request.url).pathname })
    return errorResponse(503, 'cms editing is not configured', corsHeaders)
  }

  const token = readPasscode(request)
  if (!token || !timingSafeEqual(token, env.ADMIN_SECRET)) {
    return errorResponse(401, 'invalid passcode', corsHeaders)
  }

  return null
}

export async function guardRequest(
  request: Request,
  env: TripsEnv,
  options: { requireAuth?: boolean; requireDb?: boolean } = {},
): Promise<{ corsHeaders: Record<string, string>; error?: Response }> {
  const corsHeaders = getTripCorsHeaders(request)
  const url = new URL(request.url)

  const rateLimit = await checkRateLimit(request, url.pathname)
  if (!rateLimit.allowed) {
    return {
      corsHeaders,
      error: tooManyRequests(API_CONFIG.RATE_LIMIT.WINDOW_SECONDS, corsHeaders),
    }
  }

  if (options.requireAuth) {
    const authErr = await guardAdmin(request, env, corsHeaders)
    if (authErr) return { corsHeaders, error: authErr }
  }

  if (options.requireDb !== false && !env.DB) {
    logger.warn('D1 DB binding not configured', { endpoint: url.pathname })
    return {
      corsHeaders,
      error: errorResponse(503, 'trips database not configured', corsHeaders),
    }
  }

  return { corsHeaders }
}

async function guardAdmin(
  request: Request,
  env: TripsEnv,
  corsHeaders: Record<string, string>,
): Promise<Response | null> {
  if (!env.ADMIN_SECRET || !readPasscode(request)) return verifyAdmin(request, env, corsHeaders)

  const unavailable = () => errorResponse(503, 'sign-in is unavailable', corsHeaders)
  if (!env.DB) {
    logger.warn('D1 DB binding not configured; refusing the sign-in')
    return unavailable()
  }

  try {
    const attempt = await claimAuthAttempt(env.DB, request)
    if (!attempt.allowed) return lockedOut(attempt.siteWide, attempt.retryAfterSeconds, corsHeaders)
    const authErr = verifyAdmin(request, env, corsHeaders)
    await (authErr ? attempt.failed() : attempt.succeeded())
    return authErr
  } catch (err) {
    logger.warn('attempt counter unavailable; refusing the sign-in', {
      error: err instanceof Error ? err.message : 'unknown',
    })
    return unavailable()
  }
}

function lockedOut(siteWide: boolean, retryAfterSeconds: number, corsHeaders: Record<string, string>): Response {
  const minutes = Math.ceil(retryAfterSeconds / 60)
  const where = siteWide ? 'across the site' : 'from this address'
  const message = `sign-in locked: too many wrong passcodes ${where}. try again in ${minutes} min`
  return errorResponse(429, message, { ...corsHeaders, 'Retry-After': String(retryAfterSeconds) })
}

function tooManyRequests(retryAfterSeconds: number, corsHeaders: Record<string, string>): Response {
  return errorResponse(429, 'rate limit exceeded', { ...corsHeaders, 'Retry-After': String(retryAfterSeconds) })
}

export async function removeStoredFiles(bucket: R2Bucket | undefined, keys: string[]): Promise<void> {
  if (!bucket) return
  for (const key of keys) {
    try {
      await bucket.delete(key)
    } catch (err) {
      logger.error('Failed to remove stored trip image', { key, error: err instanceof Error ? err.message : 'unknown' })
    }
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
