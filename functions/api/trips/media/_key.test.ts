import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../../_testing/sqliteD1'
import { installFakeCaches } from '../../_testing/fakeCaches'
import { onRequestGet } from './[key]'

const KEY = 'trips/tokyo/a b.png'
let t: TestD1
let db: D1Database | undefined

const IMAGES = {
  get: async (key: string) =>
    key === KEY ? { body: new Response('png-bytes').body, httpMetadata: { contentType: 'image/png' } } : null,
}

function get(rawKey: string): Promise<Response> {
  installFakeCaches()
  const request = new Request(`https://kgeng.dev/api/trips/media/${rawKey}`)
  return (onRequestGet as (ctx: never) => Promise<Response>)({ request, env: { IMAGES, DB: db }, params: { key: rawKey } } as never)
}

describe('GET /api/trips/media/[key]', () => {
  beforeEach(async () => {
    t = await createTestD1()
    db = t.db
    t.raw.run("INSERT INTO spots (id, region_id, name, bucket) VALUES ('spot-1', 'reg-tw-taipei', 'jiufen', 'visited')")
    t.raw.run("INSERT INTO spot_images (id, spot_id, r2_key) VALUES ('img-1', 'spot-1', ?)", [KEY])
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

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

  it.each([
    ['has no row', () => { t.raw.run('DELETE FROM spot_images') }, 404],
    ['cannot be looked up', () => { t.raw.run('DROP TABLE spot_images') }, 503],
    ['has no database to check', () => { db = undefined }, 503],
  ])('SITE-108: a stored file that %s is not served', async (_label, arrange, status) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    arrange()
    const res = await get('trips%2Ftokyo%2Fa%20b.png')
    expect(res.status).toBe(status)
    expect(await res.text()).not.toContain('png-bytes')
  })
})
