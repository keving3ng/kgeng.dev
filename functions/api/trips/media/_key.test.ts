import { afterEach, describe, expect, it, vi } from 'vitest'
import { installFakeCaches } from '../../_testing/fakeCaches'
import { onRequestGet } from './[key]'

const IMAGES = {
  get: async (key: string) =>
    key === 'trips/tokyo/a b.png' ? { body: new Response('png-bytes').body, httpMetadata: { contentType: 'image/png' } } : null,
}

function get(rawKey: string): Promise<Response> {
  installFakeCaches()
  const request = new Request(`https://kgeng.dev/api/trips/media/${rawKey}`)
  return (onRequestGet as (ctx: never) => Promise<Response>)({ request, env: { IMAGES }, params: { key: rawKey } } as never)
}

describe('GET /api/trips/media/[key]', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('SITE-80: a malformed percent escape returns a 400 JSON error instead of crashing with 500', async () => {
    const res = await get('%E0%A4%A')
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid media key' })
  })

  it('streams a valid percent-encoded key from R2', async () => {
    const res = await get('trips%2Ftokyo%2Fa%20b.png')
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('image/png')
    expect(await res.text()).toBe('png-bytes')
  })
})
