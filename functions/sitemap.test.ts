import { afterEach, expect, it, vi } from 'vitest'
import { onRequestGet } from './sitemap.xml'

afterEach(() => vi.restoreAllMocks())

it('answers 503 instead of a cacheable sitemap without posts when the posts cannot be read', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const DB = { prepare: () => ({ all: () => Promise.reject(new Error('D1_ERROR: network connection lost')) }) }
  const handler = onRequestGet as unknown as (ctx: { env: unknown }) => Promise<Response>
  const response = await handler({ env: { DB } })
  expect(response.status).toBe(503)
})
