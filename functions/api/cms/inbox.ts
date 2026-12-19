import { errorResponse, jsonResponse, logger } from '../_shared'
import { deleteExpiredMailNotes, isMissingStarredColumn, listInboxNotes } from '../mail/_inbox'
import { TripsEnv, guardRequest, handleOptions } from '../trips/_helpers'

export const onRequestOptions = handleOptions

export const onRequestGet: PagesFunction<TripsEnv> = async ({ request, env }) => {
  const guard = await guardRequest(request, env, { requireAuth: true })
  const headers = { ...guard.corsHeaders, 'Cache-Control': 'no-store' }
  if (guard.error) return guard.error

  try {
    const removed = await deleteExpiredMailNotes(env.DB!, new Date())
    if (removed > 0) logger.info('mail notes past retention deleted', { endpoint: '/api/cms/inbox', removed })
    const notes = await listInboxNotes(env.DB!)
    return jsonResponse({ notes }, 200, headers)
  } catch (err) {
    if (isMissingStarredColumn(err)) {
      logger.error('mail inbox needs migration 0009_mail_starred.sql', { endpoint: '/api/cms/inbox' })
      return errorResponse(503, 'the mail inbox needs a database update (migration 0009)', headers)
    }
    logger.error('Failed to list mail inbox', { error: err instanceof Error ? err.message : 'unknown' })
    return errorResponse(500, 'failed to list notes', headers)
  }
}
