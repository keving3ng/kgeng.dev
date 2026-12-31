import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installFakeCaches } from './_testing/fakeCaches'
import { onRequestGet } from './recipes'

interface Recipe {
  id: string
  name: string
  notes: string | null
  hasContent: boolean | null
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
let queryPages: Record<string, () => Response>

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
  queryPages = { first: () => Response.json({ results: [recipePage], has_more: false, next_cursor: null }) }
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { body?: string }) => {
    if (url.includes('/databases/')) return queryPages[JSON.parse(init?.body ?? '{}').start_cursor ?? 'first']()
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

it('says it does not know, rather than empty, when a content check is rate limited (SITE-105)', async () => {
  blockStatus = 429
  const [recipe] = (await (await listRecipes()).json()) as Recipe[]
  expect(recipe.hasContent).toBeNull()
})

it('lists recipes from every Notion result page (SITE-105)', async () => {
  queryPages = {
    first: () => Response.json({ results: [recipePage], has_more: true, next_cursor: 'second' }),
    second: () => Response.json({ results: [{ ...recipePage, id: 'page-2' }], has_more: false, next_cursor: null }),
  }
  const recipes = (await (await listRecipes()).json()) as Recipe[]
  expect(recipes.map((recipe) => recipe.id)).toEqual(['page-1', 'page-2'])
})

it('fails instead of serving a cut-off list when a later Notion result page fails (SITE-105)', async () => {
  queryPages = {
    first: () => Response.json({ results: [recipePage], has_more: true, next_cursor: 'second' }),
    second: () => Response.json({ code: 'rate_limited' }, { status: 429 }),
  }
  expect((await listRecipes()).status).toBe(500)
})
