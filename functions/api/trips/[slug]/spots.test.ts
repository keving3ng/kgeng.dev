import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../../_testing/sqliteD1'
import { installFakeCaches } from '../../_testing/fakeCaches'
import { onRequestDelete } from './spots'
import type { TripsEnv } from '../_helpers'

const SECRET = 'correct-horse'
const KEYS = ['trips/spot-1/a.png', 'trips/spot-1/b.png']
const OTHER_KEY = 'trips/spot-2/c.png'

let t: TestD1
let objects: Set<string>
let brokenKeys: Set<string>
let env: TripsEnv

const IMAGES = {
  delete: async (key: string) => {
    if (brokenKeys.has(key)) throw new Error('bucket down')
    objects.delete(key)
  },
}

function remove(slug: string, id = 'spot-1'): Promise<Response> {
  const request = new Request(`https://kgeng.dev/api/trips/${slug}/spots?id=${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${SECRET}` },
  })
  return (onRequestDelete as unknown as (ctx: unknown) => Promise<Response>)({ request, env, params: { slug } })
}

function ids(table: 'spots' | 'spot_images'): unknown[] {
  return (t.raw.exec(`SELECT id FROM ${table} WHERE id LIKE 'spot-%' OR id LIKE 'img-%' ORDER BY id`)[0]?.values ?? []).flat()
}

describe('DELETE /api/trips/:slug/spots', () => {
  let slug: string

  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
    t.raw.run('PRAGMA foreign_keys = ON')
    t.raw.run('DELETE FROM spots')
    slug = String(t.raw.exec("SELECT t.slug FROM trips t JOIN regions r ON r.trip_id = t.id WHERE r.id = 'reg-tw-taipei'")[0].values[0][0])
    t.raw.run("INSERT INTO trips (id, slug, title, country) VALUES ('trip-other', 'other-trip', 'other', 'xx')")
    t.raw.run("INSERT INTO spots (id, region_id, name, bucket) VALUES ('spot-1', 'reg-tw-taipei', 'jiufen', 'visited'), ('spot-2', 'reg-tw-taipei', 'tamsui', 'visited')")
    t.raw.run('INSERT INTO spot_images (id, spot_id, r2_key) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)', [
      'img-a', 'spot-1', KEYS[0], 'img-b', 'spot-1', KEYS[1], 'img-c', 'spot-2', OTHER_KEY,
    ])
    objects = new Set([...KEYS, OTHER_KEY])
    brokenKeys = new Set()
    env = { DB: t.db, IMAGES: IMAGES as unknown as R2Bucket, ADMIN_SECRET: SECRET }
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('removes the spot, its image rows and its files, and nothing of another spot', async () => {
    expect((await remove(slug)).status).toBe(200)
    expect(ids('spots')).toEqual(['spot-2'])
    expect(ids('spot_images')).toEqual(['img-c'])
    expect([...objects]).toEqual([OTHER_KEY])
  })

  it('keeps the files when the row delete fails (SITE-101)', async () => {
    t.raw.run("CREATE TRIGGER refuse BEFORE DELETE ON spots BEGIN SELECT RAISE(ABORT, 'db down'); END")
    expect((await remove(slug)).status).toBe(500)
    expect(ids('spots')).toEqual(['spot-1', 'spot-2'])
    expect([...objects]).toEqual([...KEYS, OTHER_KEY])
  })

  it('keeps the spot and its files when the slug is another trip (SITE-101)', async () => {
    expect((await remove('other-trip')).status).toBe(404)
    expect(ids('spots')).toEqual(['spot-1', 'spot-2'])
    expect([...objects]).toEqual([...KEYS, OTHER_KEY])
  })

  it('still deletes the spot and its other files, and logs the key, when one file cannot be removed', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    brokenKeys.add(KEYS[0])
    expect((await remove(slug)).status).toBe(200)
    expect(ids('spots')).toEqual(['spot-2'])
    expect([...objects]).toEqual([KEYS[0], OTHER_KEY])
    expect(JSON.stringify(log.mock.calls)).toContain(KEYS[0])
  })
})
