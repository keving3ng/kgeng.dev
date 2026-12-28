import {
  errorResponse,
  fetchNotionPageBlocks,
  guardPublicRead,
  jsonResponse,
  logger,
  notionFetch,
  publicCacheControl,
  withEdgeCache,
} from '../_shared'
import { API_CONFIG } from '../config'
import { NotionPage, getTitle, getTags, getUrl, getNotes } from '../types/notion'

interface Env {
  NOTION_API_KEY: string
  NOTION_RECIPES_DATABASE_ID: string
}

type ParentedPage = NotionPage & { parent?: { database_id?: string } }

const bareId = (value: string): string => value.replace(/-/g, '').toLowerCase()

const isInDatabase = (page: ParentedPage, databaseId: string): boolean =>
  bareId(page.parent?.database_id ?? '') === bareId(databaseId)

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { NOTION_API_KEY, NOTION_RECIPES_DATABASE_ID } = context.env
  const id = context.params.id as string
  const { corsHeaders, isLocalDev, error } = await guardPublicRead(context.request, 'recipes-id')

  if (!NOTION_API_KEY || !NOTION_RECIPES_DATABASE_ID) {
    return errorResponse(500, 'Server configuration error', corsHeaders)
  }
  if (error) return error

  return withEdgeCache(context, isLocalDev, async () => {
    try {
      const pageResponse = await notionFetch(NOTION_API_KEY, `pages/${id}`)
      if (!pageResponse.ok) {
        if (pageResponse.status === 404) {
          return errorResponse(404, 'Recipe not found', corsHeaders)
        }
        const errorText = await pageResponse.text()
        logger.error('Notion API error', { endpoint: 'recipes/id', status: pageResponse.status, id, detail: errorText })
        return errorResponse(500, 'Failed to fetch recipe', corsHeaders)
      }

      const page = (await pageResponse.json()) as ParentedPage
      if (!isInDatabase(page, NOTION_RECIPES_DATABASE_ID)) {
        return errorResponse(404, 'Recipe not found', corsHeaders)
      }

      let blocks
      try {
        blocks = await fetchNotionPageBlocks(NOTION_API_KEY, page.id, { endpoint: 'recipes/id', id })
      } catch {
        return errorResponse(500, 'Failed to fetch content', corsHeaders)
      }

      const recipe = {
        id: page.id,
        name: getTitle(page, 'Recipe Name'),
        url: getUrl(page),
        notes: getNotes(page),
        tags: getTags(page),
        blocks,
      }

      return jsonResponse(recipe, 200, {
        ...corsHeaders,
        'Cache-Control': publicCacheControl(isLocalDev, API_CONFIG.CACHE_TTL.DETAIL),
      })
    } catch (error) {
      logger.error('Unexpected error', { endpoint: 'recipes/id', id, detail: String(error) })
      return errorResponse(500, 'An unexpected error occurred', corsHeaders)
    }
  })
}
