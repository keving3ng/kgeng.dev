import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestGet } from './[id]'

const env = { NOTION_API_KEY: 'key', NOTION_RECIPES_DATABASE_ID: 'aaaa1111bbbb2222' }

async function readRecipe(parent: Record<string, string>): Promise<Response> {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/blocks/')) return Response.json({ results: [], has_more: false, next_cursor: null })
    return Response.json({ id: 'page-1', parent, properties: {} })
  }))
  const pending: Promise<unknown>[] = []
  const handler = onRequestGet as unknown as (ctx: unknown) => Promise<Response>
  const response = await handler({
    env,
    params: { id: 'page-1' },
    request: new Request('https://kgeng.dev/api/recipes/page-1'),
    waitUntil: (promise: Promise<unknown>) => { pending.push(promise) },
  })
  await Promise.all(pending)
  return response
}

beforeEach(() => installFakeCaches())

afterEach(() => vi.unstubAllGlobals())

it('serves a page from the recipe database, however its id is dashed', async () => {
  const response = await readRecipe({ type: 'database_id', database_id: 'AAAA1111-bbbb-2222' })
  expect(response.status).toBe(200)
})

it.each([
  { type: 'database_id', database_id: 'cccc3333' },
  { type: 'page_id', page_id: 'aaaa1111bbbb2222' },
])('hides a page whose parent is not the recipe database (SITE-98): %o', async (parent) => {
  const response = await readRecipe(parent as Record<string, string>)
  expect(response.status).toBe(404)
})
