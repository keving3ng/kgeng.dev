import { notionFetch } from '../_shared'
import { NotionParent, isInDatabase } from '../recipes/_membership'

const BLOCK_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const MAX_BLOCK_DEPTH = 20

export interface PublishedImageEnv {
  DB?: D1Database
  NOTION_API_KEY: string
  NOTION_RECIPES_DATABASE_ID?: string
}

async function isOnPublishedPost(db: D1Database, blockId: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS found FROM posts WHERE published = 1 AND instr(blocks, ?) > 0 LIMIT 1')
    .bind(`"id":${JSON.stringify(blockId)}`)
    .first()
  return row !== null
}

async function readParent(apiKey: string, path: string): Promise<NotionParent | null> {
  const response = await notionFetch(apiKey, path)
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Notion ${path} failed (${response.status}): ${await response.text()}`)
  return ((await response.json()) as { parent?: NotionParent }).parent ?? null
}

async function isOnRecipe(apiKey: string, recipesDatabaseId: string, blockId: string): Promise<boolean> {
  let parent = await readParent(apiKey, `blocks/${blockId}`)
  for (let depth = 0; parent?.block_id && depth < MAX_BLOCK_DEPTH; depth++) {
    parent = await readParent(apiKey, `blocks/${parent.block_id}`)
  }
  if (!parent?.page_id) return false

  const pageParent = await readParent(apiKey, `pages/${parent.page_id}`)
  return pageParent !== null && isInDatabase({ parent: pageParent }, recipesDatabaseId)
}

export async function isPublishedImage(env: PublishedImageEnv, blockId: string): Promise<boolean> {
  if (!BLOCK_ID.test(blockId)) return false
  if (env.DB && (await isOnPublishedPost(env.DB, blockId))) return true
  if (!env.NOTION_RECIPES_DATABASE_ID) return false
  return isOnRecipe(env.NOTION_API_KEY, env.NOTION_RECIPES_DATABASE_ID, blockId)
}
