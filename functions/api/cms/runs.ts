import { errorResponse, jsonResponse, logger } from '../_shared'
import { parseRunFeed } from '../../../src/lib/runs/runFeed'
import { saveRuns } from '../runs/_store'
import { handleOptions } from '../trips/_helpers'
import { CmsPublishEnv, guardPublishRequest } from './_publishAuth'

/**
 * POST /api/cms/runs — the daily job sends recent runs for the homepage.
 * Auth: `Authorization: Bearer <RUNS_FEED_SECRET>`, a secret only this route accepts (botkit holds it).
 * Body: `{ version: 1, runs: [{ id, startedAt, meters, movingSeconds, altitude?, speed? }] }` (src/lib/runs/runFeed.ts).
 * Sending a run again updates it. Samples become a 72-point shape and are not kept. Unknown fields are refused.
 * 200 stored, 400 invalid, 401 bad secret, 413 too large, 503 secret unset.
 */

const MAX_BODY_BYTES = 2_097_152

export const onRequestOptions = handleOptions

export const onRequestPost: PagesFunction<CmsPublishEnv> = async ({ request, env }) => {
  const guard = await guardPublishRequest(request, env, 'runs')
  if (guard.error) return guard.error
  const { corsHeaders, db } = guard

  const text = await request.text()
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return errorResponse(413, `body must be at most ${MAX_BODY_BYTES} bytes`, corsHeaders)
  }

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return errorResponse(400, 'body must be valid json', corsHeaders)
  }

  const parsed = parseRunFeed(raw)
  if (!parsed.ok) return errorResponse(400, parsed.message, corsHeaders)

  try {
    await saveRuns(db, parsed.runs)
    return jsonResponse({ ok: true, saved: parsed.runs.length }, 200, corsHeaders)
  } catch (err) {
    logger.error('Failed to store runs', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to store runs', corsHeaders)
  }
}
