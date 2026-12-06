import { fetchNotionPageBlocks, notionFetch } from '../_shared'
import {
  NotionBlock,
  NotionDatabaseQueryResponse,
  NotionPage,
  getDate,
  getPublished,
  getSlug,
  getTags,
  getTitle,
} from '../types/notion'

export interface SyncedNotionPost {
  id: string
  notionPageId: string
  title: string
  slug: string
  tags: string[]
  date: string | null
  published: boolean
  blocks: NotionBlock[]
}

export async function fetchNotionPostPages(
  apiKey: string,
  databaseId: string,
  options: { publishedOnly?: boolean } = {},
): Promise<NotionPage[]> {
  const pages: NotionPage[] = []
  let startCursor: string | undefined

  do {
    const body: Record<string, unknown> = {
      sorts: [{ property: 'Date', direction: 'descending' }],
      page_size: 100,
    }
    if (options.publishedOnly) {
      body.filter = {
        property: 'Published',
        checkbox: { equals: true },
      }
    }
    if (startCursor) {
      body.start_cursor = startCursor
    }

    const response = await notionFetch(apiKey, `databases/${databaseId}/query`, { method: 'POST', body })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Notion query failed (${response.status}): ${errorText}`)
    }

    const data = (await response.json()) as NotionDatabaseQueryResponse
    pages.push(...data.results)
    startCursor = data.has_more && data.next_cursor ? data.next_cursor : undefined
  } while (startCursor)

  return pages
}

export async function fetchNotionPageById(apiKey: string, pageId: string): Promise<NotionPage> {
  const response = await notionFetch(apiKey, `pages/${pageId}`)

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Notion page fetch failed (${response.status}): ${errorText}`)
  }

  return (await response.json()) as NotionPage
}

export async function fetchNotionPostWithBlocks(
  apiKey: string,
  page: NotionPage,
): Promise<SyncedNotionPost> {
  const blocks = await fetchNotionPageBlocks(apiKey, page.id, { endpoint: 'posts/sync' })

  return {
    id: page.id,
    notionPageId: page.id,
    title: getTitle(page),
    slug: getSlug(page),
    tags: getTags(page),
    date: getDate(page),
    published: getPublished(page),
    blocks,
  }
}
