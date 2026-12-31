import { errorResponse, jsonResponse, logger, notionFetch } from '../../_shared'
import {
  SyncedNotionPost,
  fetchNotionPageById,
  fetchNotionPostPages,
  fetchNotionPostWithBlocks,
} from '../../posts/_notion'
import { parseSyncBody } from './_syncBody'
import { getPublishedNotionPageIds, unpublishNotionPosts, upsertNotionPosts } from '../../posts/_store'
import { NotionParent, isInDatabase } from '../../recipes/_membership'
import { TripsEnv, guardRequest, handleOptions } from '../../trips/_helpers'

interface SyncEnv extends TripsEnv {
  NOTION_API_KEY?: string
  NOTION_DATABASE_ID?: string
}

async function isGoneFromDatabase(apiKey: string, databaseId: string, pageId: string): Promise<boolean> {
  const response = await notionFetch(apiKey, `pages/${pageId}`)
  if (response.status === 404) return true
  if (!response.ok) throw new Error(`Notion page check failed (${response.status}): ${await response.text()}`)
  const page = (await response.json()) as { archived?: boolean; in_trash?: boolean; parent?: NotionParent }
  return Boolean(page.in_trash || page.archived) || !isInDatabase(page, databaseId)
}

async function findRemovedPageIds(
  db: D1Database,
  apiKey: string,
  databaseId: string,
  returnedPageIds: Set<string>,
): Promise<string[]> {
  const missing = (await getPublishedNotionPageIds(db)).filter((id) => !returnedPageIds.has(id))
  for (const id of missing) {
    if (!(await isGoneFromDatabase(apiKey, databaseId, id))) {
      throw new Error(`Notion query was incomplete: page ${id} is still in the database`)
    }
  }
  return missing
}

export const onRequestOptions = handleOptions

export const onRequestPost: PagesFunction<SyncEnv> = async ({ request, env }) => {
  const { corsHeaders, error } = await guardRequest(request, env, { requireAuth: true })
  if (error) return error

  if (!env.NOTION_API_KEY || !env.NOTION_DATABASE_ID) {
    return errorResponse(503, 'notion integration is not configured', corsHeaders)
  }

  try {
    const body = parseSyncBody(await request.text())
    if (!body.ok) return errorResponse(400, body.message, corsHeaders)
    const { notionPageId } = body

    const pages = notionPageId
      ? [await fetchNotionPageById(env.NOTION_API_KEY, notionPageId)]
      : await fetchNotionPostPages(env.NOTION_API_KEY, env.NOTION_DATABASE_ID)

    const removedPageIds = notionPageId
      ? []
      : await findRemovedPageIds(
          env.DB!,
          env.NOTION_API_KEY,
          env.NOTION_DATABASE_ID,
          new Set(pages.map((page) => page.id)),
        )

    const syncedPosts: SyncedNotionPost[] = []
    const batchSize = 3
    for (let i = 0; i < pages.length; i += batchSize) {
      const batch = pages.slice(i, i + batchSize)
      const results = await Promise.all(
        batch.map((page) => fetchNotionPostWithBlocks(env.NOTION_API_KEY!, page)),
      )
      syncedPosts.push(...results)
    }

    if (removedPageIds.length > 0) {
      await unpublishNotionPosts(env.DB!, removedPageIds)
      logger.info('Unpublished posts whose notion page is gone', { notionPageIds: removedPageIds })
    }

    const result = await upsertNotionPosts(env.DB!, syncedPosts)
    if (result.skipped.length > 0) {
      logger.warn('Skipped notion posts whose slug belongs to a bullpen post', { skipped: result.skipped })
    }
    if (result.clashes.length > 0) {
      logger.warn('Skipped notion pages that share a slug', { clashes: result.clashes })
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
