import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestDelete, onRequestPost } from './images'
import type { TripsEnv } from './_helpers'

const SECRET = 'correct-horse'
const AUTH = { Authorization: `Bearer ${SECRET}` }

let t: TestD1
let objects: Map<string, { body: ArrayBuffer; contentType?: string }>
let env: TripsEnv

const IMAGES = {
  put: async (key: string, body: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string } }) => {
    objects.set(key, { body, contentType: opts?.httpMetadata?.contentType })
  },
  delete: async (key: string) => {
    objects.delete(key)
  },
}

function call(handler: unknown, request: Request): Promise<Response> {
  return (handler as (ctx: never) => Promise<Response>)({ request, env } as never)
}

function upload(fields: { spotId?: string; caption?: string; file?: File }, headers: Record<string, string> = AUTH): Promise<Response> {
  const form = new FormData()
  if (fields.spotId !== undefined) form.set('spotId', fields.spotId)
  if (fields.caption !== undefined) form.set('caption', fields.caption)
  if (fields.file) form.set('file', fields.file)
  return call(onRequestPost, new Request('https://kgeng.dev/api/trips/images', { method: 'POST', headers, body: form }))
}

function remove(id: string | null, headers: Record<string, string> = AUTH): Promise<Response> {
  const query = id === null ? '' : `?id=${encodeURIComponent(id)}`
  return call(onRequestDelete, new Request(`https://kgeng.dev/api/trips/images${query}`, { method: 'DELETE', headers }))
}

function imageRows(): unknown[][] {
  return t.raw.exec('SELECT id, spot_id, r2_key, caption, sort_order FROM spot_images ORDER BY sort_order')[0]?.values ?? []
}

const png = (bytes = 4) => new File([new Uint8Array(bytes)], 'a.png', { type: 'image/png' })

describe('/api/trips/images', () => {
  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
    t.raw.run("INSERT INTO spots (id, region_id, name, bucket) VALUES ('spot-1', 'reg-tw-taipei', 'jiufen', 'visited')")
    objects = new Map()
    env = { DB: t.db, IMAGES: IMAGES as unknown as R2Bucket, ADMIN_SECRET: SECRET }
  })

  afterEach(() => vi.unstubAllGlobals())

  it('stores an upload in R2 under trips/<spot>/<id>.<ext> and appends it to the spot', async () => {
    const first = await upload({ spotId: 'spot-1', caption: '  Night Market ', file: png() })
    expect(first.status).toBe(201)
    const body = (await first.json()) as { id: string; r2Key: string; url: string; caption: string; sortOrder: number }
    expect(body.r2Key).toBe(`trips/spot-1/${body.id}.png`)
    expect(body).toMatchObject({ spotId: 'spot-1', caption: 'night market', sortOrder: 0, url: `/api/trips/media/${encodeURIComponent(body.r2Key)}` })
    expect(objects.get(body.r2Key)).toMatchObject({ contentType: 'image/png' })
    expect(objects.get(body.r2Key)?.body.byteLength).toBe(4)

    const second = (await (await upload({ spotId: 'spot-1', file: new File(['x'], 'b.webp', { type: 'image/webp' }) })).json()) as { r2Key: string; sortOrder: number }
    expect(second.r2Key).toMatch(/^trips\/spot-1\/img-[0-9a-f]{8}\.webp$/)
    expect(imageRows()).toEqual([
      [body.id, 'spot-1', body.r2Key, 'night market', 0],
      [expect.any(String), 'spot-1', second.r2Key, null, 1],
    ])
  })

  it('accepts a file of exactly 10 MB', async () => {
    expect((await upload({ spotId: 'spot-1', file: png(10 * 1024 * 1024) })).status).toBe(201)
  })

  it.each([
    ['no token', {}, { spotId: 'spot-1', file: png() }, 401],
    ['a wrong token', { Authorization: 'Bearer nope' }, { spotId: 'spot-1', file: png() }, 401],
    ['no spotId', AUTH, { file: png() }, 400],
    ['no file', AUTH, { spotId: 'spot-1' }, 400],
    ['a non-image mime type', AUTH, { spotId: 'spot-1', file: new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }) }, 400],
    ['a file over 10 MB', AUTH, { spotId: 'spot-1', file: png(10 * 1024 * 1024 + 1) }, 400],
    ['an unknown spot', AUTH, { spotId: 'spot-missing', file: png() }, 404],
  ])('rejects an upload with %s and stores nothing', async (_label, headers, fields, status) => {
    expect((await upload(fields, headers)).status).toBe(status)
    expect(objects.size).toBe(0)
    expect(imageRows()).toEqual([])
  })

  it.each([
    ['R2', { IMAGES: undefined }],
    ['D1', { DB: undefined }],
  ])('returns 503 for an authorised upload when %s is not bound', async (_label, missing) => {
    env = { ...env, ...missing }
    expect((await upload({ spotId: 'spot-1', file: png() })).status).toBe(503)
    expect(objects.size).toBe(0)
  })

  it('delete removes the R2 object and the row', async () => {
    const { id, r2Key } = (await (await upload({ spotId: 'spot-1', file: png() })).json()) as { id: string; r2Key: string }
    const res = await remove(id)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(objects.has(r2Key)).toBe(false)
    expect(imageRows()).toEqual([])
  })

  it('keeps the file when the row delete fails (SITE-101)', async () => {
    const { id, r2Key } = (await (await upload({ spotId: 'spot-1', file: png() })).json()) as { id: string; r2Key: string }
    t.raw.run("CREATE TRIGGER refuse BEFORE DELETE ON spot_images BEGIN SELECT RAISE(ABORT, 'db down'); END")
    expect((await remove(id)).status).toBe(500)
    expect(objects.has(r2Key)).toBe(true)
    expect(imageRows()).toHaveLength(1)
  })

  it.each([
    ['no token', {}, 'id', 401],
    ['no id', AUTH, null, 400],
    ['an unknown id', AUTH, 'img-missing', 404],
  ])('delete with %s leaves the image in place', async (_label, headers, id, status) => {
    const { id: realId, r2Key } = (await (await upload({ spotId: 'spot-1', file: png() })).json()) as { id: string; r2Key: string }
    expect((await remove(id === 'id' ? realId : id, headers)).status).toBe(status)
    expect(objects.has(r2Key)).toBe(true)
    expect(imageRows()).toHaveLength(1)
  })
})
