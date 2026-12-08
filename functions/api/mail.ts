import { checkRateLimit, errorResponse, getCorsHeaders, isLocalDevelopment, jsonResponse, logger } from './_shared'
import { MAIL_LIMITS, newReceiptCode, parseMailRequest } from './mail/_note'
import { checkMailLimits, forgetOldIpHashes, hashIp, insertMailNote } from './mail/_store'
import { verifyTurnstile } from './mail/_turnstile'

/**
 * POST /api/mail — a visitor drops a private note for Kevin in the mail room (SITE-47,
 * plan in docs/mail-room.md). Public, no auth; abuse layers in order: per-IP edge rate limit,
 * size/shape checks, honeypot + minimum time on form (silently dropped), Turnstile, D1 limits.
 *
 * Body: { body, name?, reply_to?, website (honeypot, leave empty), elapsed_ms, turnstile_token }
 * 201 { receipt: "MR-XXXX" } · 400 invalid · 403 turnstile failed · 413 too large ·
 * 429 too many notes from this sender · 503 mail room full today, or not configured.
 * Note text is untrusted and never returned by this route.
 */

export interface MailEnv {
  DB?: D1Database
  TURNSTILE_SECRET_KEY?: string
  MAIL_IP_SALT?: string
}

function corsHeaders(request: Request): Record<string, string> {
  return {
    ...getCorsHeaders(request.headers.get('Origin')),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

export async function onRequestOptions({ request }: { request: Request }): Promise<Response> {
  return new Response(null, { status: 204, headers: corsHeaders(request) })
}

export const onRequestPost: PagesFunction<MailEnv> = async ({ request, env }) => {
  const cors = corsHeaders(request)

  if (!isLocalDevelopment(new URL(request.url))) {
    const { allowed } = await checkRateLimit(request, 'mail-send')
    if (!allowed) return errorResponse(429, 'too many requests; try again later', cors)
  }

  const db = env.DB
  if (!db || !env.TURNSTILE_SECRET_KEY || !env.MAIL_IP_SALT) {
    logger.warn('mail room not configured', {
      endpoint: '/api/mail',
      db: Boolean(db),
      turnstile: Boolean(env.TURNSTILE_SECRET_KEY),
      salt: Boolean(env.MAIL_IP_SALT),
    })
    return errorResponse(503, 'the mail room is not open yet', cors)
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).length > MAIL_LIMITS.MAX_REQUEST_BYTES) {
    return errorResponse(413, 'note is too large', cors)
  }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return errorResponse(400, 'body must be valid json', cors)
  }

  const parsed = parseMailRequest(raw)
  if (parsed.kind === 'invalid') return errorResponse(400, parsed.message, cors)
  if (parsed.kind === 'drop') return jsonResponse({ receipt: newReceiptCode() }, 201, cors)
  const { turnstileToken, ...note } = parsed.note

  const ip = request.headers.get('CF-Connecting-IP')
  if (!(await verifyTurnstile(env.TURNSTILE_SECRET_KEY, turnstileToken, ip))) {
    return errorResponse(403, 'human check failed; please try again', cors)
  }

  const now = new Date()
  try {
    const ipHash = await hashIp(ip ?? 'unknown', env.MAIL_IP_SALT)
    const limit = await checkMailLimits(db, ipHash, now)
    if (limit === 'site') return errorResponse(503, 'the mail room is full today', cors)
    if (limit === 'ip') return errorResponse(429, 'too many notes from you; try again later', cors)

    const receipt = await insertMailNote(db, note, ipHash, now)
    try {
      await forgetOldIpHashes(db, now)
    } catch (err) {
      logger.warn('Failed to clear old mail ip hashes', { error: err instanceof Error ? err.message : 'unknown' })
    }
    logger.info('mail note received', { endpoint: '/api/mail', receipt })
    return jsonResponse({ receipt }, 201, cors)
  } catch (err) {
    logger.error('Failed to store mail note', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to store note', cors)
  }
}
