import { errorResponse, jsonResponse, logger } from '../../_shared'
import { BULLPEN_SOURCE, upsertBullpenPost } from '../../posts/_store'
import { handleOptions } from '../../trips/_helpers'
import { CmsPublishEnv, guardPublishRequest } from '../_publishAuth'

/**
 * PUT /api/cms/posts/<slug> — create or update a bullpen-source post (Leon's blog).
 * Auth: `Authorization: Bearer <BULLPEN_PUBLISH_SECRET>` (Bullpen holds it as `kgeng-cms-admin-secret`).
 * Kevin's ADMIN_SECRET is not accepted here; see _publishAuth.ts.
 * Body: `{ title, markdown, source: 'bullpen', published }`.
 * 201 created, 200 updated, 400 invalid input, 401 bad secret, 409 slug owned by a Notion post,
 * 503 publish secret unset (or equal to ADMIN_SECRET).
 */

/** Same shape Bullpen enforces (BLOG_SLUG_PATTERN). */
const SLUG_PATTERN = /^[a-z0-9-]{3,80}$/
/** Slugs that collide with sibling CMS routes (POST /api/cms/posts/sync). */
const RESERVED_SLUGS = new Set(['sync'])
const MAX_TITLE_LENGTH = 200
const MAX_MARKDOWN_LENGTH = 200_000

interface BullpenPostBody {
  title: string
  markdown: string
  published: boolean
}

type ParseResult = { ok: true; body: BullpenPostBody } | { ok: false; message: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseBody(raw: unknown): ParseResult {
  if (!isRecord(raw)) return { ok: false, message: 'body must be a json object' }

  const { title, markdown, source, published } = raw
  if (typeof title !== 'string' || title.trim() === '' || title.length > MAX_TITLE_LENGTH) {
    return { ok: false, message: `title must be a non-empty string of at most ${MAX_TITLE_LENGTH} characters` }
  }
  if (typeof markdown !== 'string' || markdown.length > MAX_MARKDOWN_LENGTH) {
    return { ok: false, message: `markdown must be a string of at most ${MAX_MARKDOWN_LENGTH} characters` }
  }
  if (source !== BULLPEN_SOURCE) {
    return { ok: false, message: "source must be 'bullpen'" }
  }
  if (typeof published !== 'boolean') {
    return { ok: false, message: 'published must be a boolean' }
  }

  return { ok: true, body: { title: title.trim(), markdown, published } }
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

export const onRequestOptions: PagesFunction<CmsPublishEnv> = async ({ request }) => {
  return handleOptions(request)
}

export const onRequestPut: PagesFunction<CmsPublishEnv> = async ({ request, env, params }) => {
  const guard = await guardPublishRequest(request, env, 'posts')
  if (guard.error) return guard.error
  const { corsHeaders, db } = guard

  const slug = String(params.slug ?? '')
  if (!SLUG_PATTERN.test(slug) || RESERVED_SLUGS.has(slug)) {
    return errorResponse(400, 'slug must match [a-z0-9-]{3,80} and not be reserved', corsHeaders)
  }

  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return errorResponse(400, 'body must be valid json', corsHeaders)
  }

  const parsed = parseBody(raw)
  if (!parsed.ok) return errorResponse(400, parsed.message, corsHeaders)

  try {
    const result = await upsertBullpenPost(db, { slug, ...parsed.body, today: todayIsoDate() })
    if (result.kind === 'conflict') {
      return errorResponse(409, 'slug belongs to a notion post', corsHeaders)
    }

    logger.info('Bullpen post written', { endpoint: 'cms/posts/slug', slug, kind: result.kind, published: parsed.body.published })
    return jsonResponse(
      { id: result.id, slug, source: BULLPEN_SOURCE, published: parsed.body.published },
      result.kind === 'created' ? 201 : 200,
      corsHeaders,
    )
  } catch (err) {
    logger.error('Failed to write bullpen post', { slug, error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to write post', corsHeaders)
  }
}
