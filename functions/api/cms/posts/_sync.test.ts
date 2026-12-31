import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeCaches } from '../../_testing/fakeCaches'
import { createTestD1, type TestD1 } from '../../_testing/sqliteD1'
import { onRequestGet as getPost } from '../../posts/[slug]'
import { upsertBullpenPost } from '../../posts/_store'
import { onRequestPost as syncPosts } from './sync'

const SECRET = 'correct-horse'
const DATABASE = 'db'
type Json = Record<string, unknown>

const page = (id: string, extra: Json = {}): Json => ({
  id,
  parent: { type: 'database_id', database_id: DATABASE },
  properties: { Slug: { rich_text: [{ plain_text: id }] }, Published: { checkbox: true } },
  ...extra,
})
const queryPage = (ids: string[], nextCursor: string | null = null, hasMore = nextCursor !== null) =>
  () => Response.json({ results: ids.map((id) => page(id)), has_more: hasMore, next_cursor: nextCursor })
const failure = () => Response.json({ code: 'rate_limited' }, { status: 429 })

let t: TestD1
let queries: (() => Response)[]
let pageB: () => Response

function call(handler: unknown, method: string, params: Json, body?: string): Promise<Response> {
  const request = new Request('https://kgeng.dev/api', { method, body, headers: { Authorization: `Bearer ${SECRET}` } })
  const env = { DB: t.db, ADMIN_SECRET: SECRET, NOTION_API_KEY: 'key', NOTION_DATABASE_ID: DATABASE }
  return (handler as (ctx: unknown) => Promise<Response>)({ request, env, params })
}

async function sync(answers: (() => Response)[], body = '{}'): Promise<number> {
  queries = [...answers]
  return (await call(syncPosts, 'POST', {}, body)).status
}

const statuses = (...slugs: string[]) =>
  Promise.all(slugs.map(async (slug) => (await call(getPost, 'GET', { slug })).status))

describe('syncing posts from notion (SITE-106: a full sync takes down posts whose page is gone)', () => {
  beforeEach(async () => {
    installFakeCaches()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    t = await createTestD1()
    pageB = () => Response.json(page('post-b', { in_trash: true }))
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.includes('/databases/')) return (queries.shift() ?? failure)()
      if (url.includes('/blocks/')) return Response.json({ results: [], has_more: false, next_cursor: null })
      return url.endsWith('/pages/post-b') ? pageB() : Response.json(page('post-a'))
    })
    expect(await sync([queryPage(['post-a', 'post-b'])])).toBe(200)
    expect(await statuses('post-a', 'post-b')).toEqual([200, 200])
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it.each([
    ['is in the trash', () => Response.json(page('post-b', { in_trash: true }))],
    ['was deleted for good', () => Response.json({ code: 'object_not_found' }, { status: 404 })],
    ['moved to another database', () => Response.json(page('post-b', { parent: { database_id: 'other' } }))],
  ])('unpublishes a post whose page %s, and republishes it when the page returns', async (_what, answer) => {
    pageB = answer
    expect(await sync([queryPage(['post-a'])])).toBe(200)
    expect(await statuses('post-a', 'post-b')).toEqual([200, 404])
    expect(await sync([queryPage(['post-a'], 'next'), queryPage(['post-b'])])).toBe(200)
    expect(await statuses('post-a', 'post-b')).toEqual([200, 200])
  })

  it('leaves posts that did not come from notion alone', async () => {
    await upsertBullpenPost(t.db, { slug: 'leon', title: 'leon', markdown: 'hi', published: true, today: '2026-12-31' })
    t.raw.run("INSERT INTO posts (id, title, slug) VALUES ('by-hand', 'by hand', 'by-hand')")
    expect(await sync([queryPage(['post-a'])])).toBe(200)
    expect(await statuses('leon', 'by-hand', 'post-b')).toEqual([200, 200, 404])
  })

  it.each([
    ['fails', [failure], undefined],
    ['fails on its second page', [queryPage(['post-a'], 'next'), failure], undefined],
    ['stops early without a cursor', [queryPage(['post-a'], null, true)], () => Response.json(page('post-b'))],
    ['misses a page notion then cannot look up', [queryPage(['post-a'])], failure],
  ])('reports a failure and keeps both posts when the query %s', async (_what, answers, lookup) => {
    if (lookup) pageB = lookup
    expect(await sync(answers)).toBe(500)
    expect(await statuses('post-a', 'post-b')).toEqual([200, 200])
  })

  it('keeps every other post on a single-page sync', async () => {
    expect(await sync([], JSON.stringify({ notionPageId: 'post-a' }))).toBe(200)
    expect(await statuses('post-a', 'post-b')).toEqual([200, 200])
  })

  it('SITE-107: skips and names two pages that share a slug, and still saves the third', async () => {
    const titled = (id: string, title: string, slug: string) => page(id, {
      properties: { Title: { title: [{ plain_text: title }] }, Slug: { rich_text: [{ plain_text: slug }] }, Published: { checkbox: true } },
    })
    const results = [titled('post-a', 'original', 'post-a'), titled('copy', 'original (1)', 'post-a'), titled('post-b', 'b', 'post-b'), titled('third', 'third', 'third')]
    queries = [() => Response.json({ results, has_more: false, next_cursor: null })]

    const response = await call(syncPosts, 'POST', {}, '{}')

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      synced: 2,
      clashes: [{ slug: 'post-a', pages: [{ notionPageId: 'post-a', title: 'original' }, { notionPageId: 'copy', title: 'original (1)' }] }],
    })
    expect(await statuses('third', 'post-a', 'post-b')).toEqual([200, 200, 200])
  })
})
