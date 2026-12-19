import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeCaches } from './_testing/fakeCaches'
import { fetchNotionPageBlocks, withEdgeCache } from './_shared'

describe('withEdgeCache', () => {
  const context = { request: new Request('https://kgeng.dev/api/recipes'), waitUntil: async (p: Promise<unknown>) => p }

  beforeEach(installFakeCaches)
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    [200, 1],
    [500, 2],
  ])('a %i response is built %i time(s) across two requests (only successes are cached)', async (status, builds) => {
    let count = 0
    const build = async () => {
      count++
      return new Response('body', { status })
    }
    await withEdgeCache(context, false, build)
    await new Promise((resolve) => setTimeout(resolve, 0))
    const second = await withEdgeCache(context, false, build)
    expect(count).toBe(builds)
    expect(second.status).toBe(status)
  })
})

describe('fetchNotionPageBlocks', () => {
  afterEach(() => vi.unstubAllGlobals())

  const block = (id: string, hasChildren = false) => ({ id, type: 'paragraph', has_children: hasChildren })
  const page = (results: unknown[], next: string | null = null) =>
    Response.json({ results, has_more: next !== null, next_cursor: next })

  it.each([
    ['a later page of top-level blocks fails', [page([block('a')], 'c2'), new Response('busy', { status: 429 })]],
    ['a nested block fails', [page([block('a', true)]), new Response('busy', { status: 500 })]],
  ])('SITE-88: throws instead of returning a cut-off post when %s', async (_case, responses) => {
    const queue = [...responses]
    vi.stubGlobal('fetch', async () => queue.shift())
    vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(fetchNotionPageBlocks('key', 'page', {})).rejects.toThrow()
  })

  it('returns every page of blocks with their children nested', async () => {
    const queue = [page([block('a', true)], 'c2'), page([block('b')]), page([block('child')])]
    vi.stubGlobal('fetch', async () => queue.shift())

    const blocks = await fetchNotionPageBlocks('key', 'page', {})

    expect(blocks.map((b) => [b.id, b.children?.map((c) => c.id)])).toEqual([
      ['a', ['child']],
      ['b', undefined],
    ])
  })
})
