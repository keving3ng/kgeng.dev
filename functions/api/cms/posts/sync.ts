import { errorResponse, logger } from '../../_shared'
import {
  SyncedNotionPost,
  fetchNotionPageById,
  fetchNotionPostPages,
  fetchNotionPostWithBlocks,
} from '../../posts/_notion'
import { upsertNotionPosts } from '../../posts/_store'
import {
  TripsEnv,
  guardRequest,
  handleOptions,
  jsonResponse,
} from '../../trips/_helpers'

interface SyncEnv extends TripsEnv {
  NOTION_API_KEY?: string
  NOTION_DATABASE_ID?: string
}

export const onRequestOptions: PagesFunction<SyncEnv> = async ({ request }) => {
  return handleOptions(request)
}

export const onRequestPost: PagesFunction<SyncEnv> = async ({ request, env }) => {
  const { corsHeaders, error } = await guardRequest(request, env, { requireAuth: true })
  if (error) return error

  if (!env.NOTION_API_KEY || !env.NOTION_DATABASE_ID) {
    return errorResponse(503, 'notion integration is not configured', corsHeaders)
  }

  try {
    let notionPageId: string | undefined
    try {
      const body = (await request.json()) as { notionPageId?: string }
      notionPageId = body.notionPageId?.trim() || undefined
    } catch {
      // Empty body means sync all posts
    }

    const pages = notionPageId
      ? [await fetchNotionPageById(env.NOTION_API_KEY, notionPageId)]
      : await fetchNotionPostPages(env.NOTION_API_KEY, env.NOTION_DATABASE_ID)

    // Fetch blocks in small batches to respect Notion API rate limits
    const syncedPosts: SyncedNotionPost[] = []
    const batchSize = 3
    for (let i = 0; i < pages.length; i += batchSize) {
      const batch = pages.slice(i, i + batchSize)
      const results = await Promise.all(
        batch.map((page) => fetchNotionPostWithBlocks(env.NOTION_API_KEY!, page)),
      )
      syncedPosts.push(...results)
    }

    const result = await upsertNotionPosts(env.DB!, syncedPosts)
    if (result.skipped.length > 0) {
      logger.warn('Skipped notion posts whose slug belongs to a bullpen post', { skipped: result.skipped })
    }

    return jsonResponse(
      result,
      200,
      corsHeaders,
    )
  } catch (err) {
    logger.error('Failed to sync posts from Notion', {
      error: err instanceof Error ? err.message : 'unknown',
    })
    return errorResponse(500, 'failed to sync posts from notion', corsHeaders)
  }
}
