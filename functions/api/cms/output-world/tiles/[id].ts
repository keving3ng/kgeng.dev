import { errorResponse, jsonResponse, logger } from '../../../_shared'
import { NEEDS_DETAILS_MIGRATION, isMissingDetailsTable, loadTileDetail, tileExists } from '../../../output-world/_details'
import { TripsEnv, guardRequest, handleOptions } from '../../../trips/_helpers'

export const onRequestOptions = handleOptions

function tileId(params: Record<string, unknown>): number | null {
  return typeof params.id === 'string' && /^[1-9]\d{0,14}$/.test(params.id) ? Number(params.id) : null
}

export const onRequestGet: PagesFunction<TripsEnv, 'id'> = async ({ request, env, params }) => {
  const guard = await guardRequest(request, env, { requireAuth: true })
  if (guard.error) return guard.error
  const headers = { ...guard.corsHeaders, 'Cache-Control': 'no-store' }

  const id = tileId(params)
  if (id === null) return errorResponse(404, 'tile not found', headers)

  try {
    if (!(await tileExists(env.DB!, id))) return errorResponse(404, 'tile not found', headers)
    return jsonResponse({ detail: await loadTileDetail(env.DB!, id) }, 200, headers)
  } catch (err) {
    if (isMissingDetailsTable(err)) {
      logger.error('world details need migration 0015_output_world_details.sql', { endpoint: '/api/cms/output-world/tiles/[id]' })
      return errorResponse(503, NEEDS_DETAILS_MIGRATION, headers)
    }
    logger.error('Failed to read world tile detail', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to read tile detail', headers)
  }
}
