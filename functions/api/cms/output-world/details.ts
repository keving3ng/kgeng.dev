import { errorResponse, jsonResponse, logger } from '../../_shared'
import { parseWorldDetails } from '../../../../src/lib/outputWorld/details'
import { NEEDS_DETAILS_MIGRATION, isMissingDetailsTable, saveDetails } from '../../output-world/_details'
import { handleOptions } from '../../trips/_helpers'
import { CmsPublishEnv, guardPublishRequest } from '../_publishAuth'

const MAX_BODY_BYTES = 1_048_576

export const onRequestOptions = handleOptions

export const onRequestPost: PagesFunction<CmsPublishEnv> = async ({ request, env }) => {
  const guard = await guardPublishRequest(request, env, 'worldDetails')
  if (guard.error) return guard.error
  const headers = { ...guard.corsHeaders, 'Cache-Control': 'no-store' }

  const text = await request.text()
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return errorResponse(413, `body must be at most ${MAX_BODY_BYTES} bytes`, headers)
  }

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return errorResponse(400, 'body must be valid json', headers)
  }

  const parsed = parseWorldDetails(raw)
  if (!parsed.ok) return errorResponse(400, parsed.message, headers)

  try {
    await saveDetails(guard.db, parsed.details)
    return jsonResponse({ ok: true, stored: parsed.details.changes.length }, 200, headers)
  } catch (err) {
    if (isMissingDetailsTable(err)) {
      logger.error('world details need migration 0015_output_world_details.sql', { endpoint: '/api/cms/output-world/details' })
      return errorResponse(503, NEEDS_DETAILS_MIGRATION, headers)
    }
    logger.error('Failed to store world details', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to store details', headers)
  }
}
