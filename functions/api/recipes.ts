import { errorResponse, guardPublicRead, jsonResponse, logger, notionFetch, publicCacheControl, withEdgeCache } from './_shared'
import { API_CONFIG } from './config'
import { NotionDatabaseQueryResponse, NotionBlockChildrenResponse, NotionPage, getTitle, getTags, getUrl, getNotes } from './types/notion'

interface Env {
  NOTION_API_KEY: string
  NOTION_RECIPES_DATABASE_ID: string
}

function isMeaningfulBlock(block: NotionBlockChildrenResponse['results'][number]): boolean {
  if (block.type === 'bookmark' || block.type === 'link_preview') return false
  if (block.type === 'paragraph') {
    const paragraph = block.paragraph as { rich_text?: unknown[] } | undefined
    return (paragraph?.rich_text || []).length > 0
  }
  return true
}

class RecipeQueryError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super('Failed to query recipes')
  }
}

async function fetchRecipePages(apiKey: string, databaseId: string): Promise<NotionPage[]> {
  const pages: NotionPage[] = []
  let cursor: string | undefined

  do {
    const response = await notionFetch(apiKey, `databases/${databaseId}/query`, {
      method: 'POST',
      body: { page_size: API_CONFIG.NOTION_PAGE_SIZE, start_cursor: cursor },
    })
    if (!response.ok) throw new RecipeQueryError(response.status, await response.text())

    const data = (await response.json()) as NotionDatabaseQueryResponse
    pages.push(...data.results)
    cursor = data.has_more ? (data.next_cursor ?? undefined) : undefined
  } while (cursor)

  return pages
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { NOTION_API_KEY, NOTION_RECIPES_DATABASE_ID } = context.env
  const { corsHeaders, isLocalDev, error } = await guardPublicRead(context.request, 'recipes')

  if (!NOTION_API_KEY || !NOTION_RECIPES_DATABASE_ID) {
    return errorResponse(500, 'Server configuration error', corsHeaders)
  }
  if (error) return error

  const hasContent = async (pageId: string): Promise<boolean | null> => {
    try {
      const response = await notionFetch(NOTION_API_KEY, `blocks/${pageId}/children?page_size=10`)
      if (!response.ok) return null
      const blocks = (await response.json()) as NotionBlockChildrenResponse
      return blocks.results.some(isMeaningfulBlock)
    } catch {
      return null
    }
  }

  return withEdgeCache(context, isLocalDev, async () => {
    try {
      const pages = await fetchRecipePages(NOTION_API_KEY, NOTION_RECIPES_DATABASE_ID)
      const recipes = await Promise.all(
        pages.map(async (page) => ({
          id: page.id,
          name: getTitle(page, 'Recipe Name'),
          url: getUrl(page),
          notes: getNotes(page),
          tags: getTags(page),
          hasContent: await hasContent(page.id),
        })),
      )
      const contentUnknown = recipes.some((recipe) => recipe.hasContent === null)

      return jsonResponse(
        recipes,
        200,
        {
          ...corsHeaders,
          'Cache-Control': contentUnknown ? 'no-store' : publicCacheControl(isLocalDev, API_CONFIG.CACHE_TTL.LIST),
        },
      )
    } catch (error) {
      if (error instanceof RecipeQueryError) {
        logger.error('Notion API error', { endpoint: 'recipes', status: error.status, detail: error.detail })
        return errorResponse(500, 'Failed to fetch recipes', corsHeaders)
      }
      logger.error('Unexpected error', { endpoint: 'recipes', detail: String(error) })
      return errorResponse(500, 'An unexpected error occurred', corsHeaders)
    }
  })
}
