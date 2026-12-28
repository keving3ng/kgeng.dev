import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installFakeCaches } from './_testing/fakeCaches'
import { onRequestGet } from './recipes'

interface Recipe {
  name: string
  notes: string | null
  hasContent: boolean
}

const env = { NOTION_API_KEY: 'key', NOTION_RECIPES_DATABASE_ID: 'db' }
const written = { results: [{ id: 'b1', type: 'heading_2' }], has_more: false, next_cursor: null }
const recipePage = {
  id: 'page-1',
  properties: {
    'Recipe Name': { title: [{ plain_text: 'mapo ' }, { plain_text: 'tofu', annotations: { italic: true } }] },
    Notes: { rich_text: [{ plain_text: 'use ' }, { plain_text: 'doubanjiang', href: 'https://example.com' }, { plain_text: ', not gochujang' }] },
  },
}

let blockStatus: number

async function listRecipes(): Promise<Response> {
  const pending: Promise<unknown>[] = []
  const handler = onRequestGet as unknown as (ctx: unknown) => Promise<Response>
  const response = await handler({
    env,
    request: new Request('https://kgeng.dev/api/recipes'),
    waitUntil: (promise: Promise<unknown>) => { pending.push(promise) },
  })
  await Promise.all(pending)
  return response
}

beforeEach(() => {
  installFakeCaches()
  blockStatus = 200
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/databases/')) return Response.json({ results: [recipePage], has_more: false, next_cursor: null })
    return blockStatus === 200 ? Response.json(written) : Response.json({ code: 'rate_limited' }, { status: blockStatus })
  }))
})

afterEach(() => vi.unstubAllGlobals())

it('does not keep a written-up recipe marked empty after Notion rate limits one list load', async () => {
  blockStatus = 429
  await listRecipes()
  blockStatus = 200
  const [recipe] = (await (await listRecipes()).json()) as Recipe[]
  expect(recipe.hasContent).toBe(true)
})

it('returns the whole name and note when Notion splits them at a link or italics', async () => {
  const [recipe] = (await (await listRecipes()).json()) as Recipe[]
  expect(recipe).toMatchObject({ name: 'mapo tofu', notes: 'use doubanjiang, not gochujang' })
})
