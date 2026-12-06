import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeCaches } from './_testing/fakeCaches'
import { withEdgeCache } from './_shared'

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
