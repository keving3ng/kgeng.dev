import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installFakeCaches } from '../_testing/fakeCaches'
import { createTestD1 } from '../_testing/sqliteD1'
import { upsertNotionPosts } from '../posts/_store'
import { onRequestGet } from './[blockId]'

const RECIPES = 'aaaaaaaa-0000-4000-8000-000000000000'
const block = (n: number) => `bbbbbbbb-0000-4000-8000-00000000000${n}`
const page = (n: number) => `cccccccc-0000-4000-8000-00000000000${n}`

const ON_POST = block(1)
const ON_DRAFT = block(2)
const OUTSIDE = block(3)
const ON_RECIPE = block(4)
const RECIPE_COLUMN = block(5)
const UNKNOWN = block(6)
const NOTION_DOWN = block(7)
const RECIPE_PAGE = page(1)
const OUTSIDE_PAGE = page(2)
const POST_PAGE = page(3)
const DRAFT_PAGE = page(4)

const inPage = (id: string) => ({ type: 'page_id', page_id: id })
const inBlock = (id: string) => ({ type: 'block_id', block_id: id })
const imageIn = (parent: unknown) => ({
  type: 'image',
  image: { type: 'file', file: { url: 'https://prod-files-secure.s3.us-west-2.amazonaws.com/a.png' } },
  parent,
})

const NOTION: Record<string, unknown> = {
  [`blocks/${ON_POST}`]: imageIn(inPage(POST_PAGE)),
  [`blocks/${ON_DRAFT}`]: imageIn(inPage(DRAFT_PAGE)),
  [`blocks/${OUTSIDE}`]: imageIn(inPage(OUTSIDE_PAGE)),
  [`blocks/${ON_RECIPE}`]: imageIn(inBlock(RECIPE_COLUMN)),
  [`blocks/${RECIPE_COLUMN}`]: { type: 'column', parent: inPage(RECIPE_PAGE) },
  [`pages/${RECIPE_PAGE}`]: { parent: { type: 'database_id', database_id: RECIPES } },
  [`pages/${OUTSIDE_PAGE}`]: { parent: { type: 'workspace', workspace: true } },
  [`pages/${POST_PAGE}`]: { parent: { type: 'database_id', database_id: page(9) } },
  [`pages/${DRAFT_PAGE}`]: { parent: { type: 'database_id', database_id: page(9) } },
}

const post = (id: string, published: boolean, imageId: string) => ({
  id,
  notionPageId: id,
  title: id,
  slug: id,
  tags: [],
  date: null,
  published,
  blocks: [{ id: block(8), type: 'column', children: [{ id: imageId, type: 'image' }] }],
})

let db: D1Database

async function requestImage(blockId: string, stored: string[] = []): Promise<Response> {
  const handler = onRequestGet as unknown as (ctx: unknown) => Promise<Response>
  return handler({
    env: {
      DB: db,
      NOTION_API_KEY: 'key',
      NOTION_RECIPES_DATABASE_ID: RECIPES.replace(/-/g, ''),
      IMAGES: {
        get: async (key: string) => (stored.includes(key) ? { body: 'stored-bytes' } : null),
        put: async () => undefined,
      },
    },
    params: { blockId },
    request: new Request(`https://kgeng.dev/api/image/${encodeURIComponent(blockId)}`),
    waitUntil: () => undefined,
  })
}

beforeEach(async () => {
  installFakeCaches()
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('amazonaws.com')) return new Response('fresh-bytes', { headers: { 'Content-Type': 'image/png' } })
    const path = url.replace('https://api.notion.com/v1/', '')
    if (path === `blocks/${NOTION_DOWN}`) return new Response('down', { status: 503 })
    return path in NOTION ? Response.json(NOTION[path]) : new Response('missing', { status: 404 })
  })
  db = (await createTestD1()).db
  await upsertNotionPosts(db, [post(POST_PAGE, true, ON_POST), post(DRAFT_PAGE, false, ON_DRAFT)])
})

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['a published post', ON_POST],
  ['a recipe, nested in a column', ON_RECIPE],
])('serves an image on %s, fresh or from storage', async (_, blockId) => {
  const fresh = await requestImage(blockId)
  expect(fresh.status).toBe(200)
  expect(await fresh.text()).toBe('fresh-bytes')
  expect(await (await requestImage(blockId, [blockId])).text()).toBe('stored-bytes')
})

it.each([
  ['on a page outside the site', OUTSIDE],
  ['on an unpublished post', ON_DRAFT],
  ['that does not exist', UNKNOWN],
  ['whose id is not a block id', 'trips/tokyo/a.png'],
])('answers not found for an image %s, even when stored (SITE-99)', async (_, blockId) => {
  expect((await requestImage(blockId)).status).toBe(404)
  expect((await requestImage(blockId, [blockId])).status).toBe(404)
})

it('does not call an image missing when notion cannot say where it belongs', async () => {
  expect((await requestImage(NOTION_DOWN)).status).toBe(502)
})
