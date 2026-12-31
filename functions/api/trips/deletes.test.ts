import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestDelete as deleteTrip } from './[slug]'
import { onRequestDelete as deleteRegion } from './[slug]/regions'
import { onRequestGet as getMedia } from './media/[key]'
import type { TripsEnv } from './_helpers'

const SECRET = 'correct-horse'
const REGION_ONE = ['trips/spot-1/a.png', 'trips/spot-1/b.png', 'trips/spot-2/c.png']
const REGION_TWO = ['trips/spot-3/d.png']
const OTHER_TRIP = ['trips/spot-4/e.png']
const ALL = [...REGION_ONE, ...REGION_TWO, ...OTHER_TRIP]

let t: TestD1
let objects: Set<string>
let brokenKeys: Set<string>
let env: TripsEnv

const IMAGES = {
  get: async (key: string) => (objects.has(key) ? { body: new Response('bytes').body } : null),
  delete: async (key: string) => {
    if (brokenKeys.has(key)) throw new Error('bucket down')
    objects.delete(key)
  },
}

function call(handler: unknown, path: string, method: string, params: Record<string, string>): Promise<Response> {
  const request = new Request(`https://kgeng.dev/api/trips/${path}`, { method, headers: { Authorization: `Bearer ${SECRET}` } })
  return (handler as (ctx: unknown) => Promise<Response>)({ request, env, params })
}

const removeRegion = (slug = 'one', id = 'reg-1') => call(deleteRegion, `${slug}/regions?id=${id}`, 'DELETE', { slug })
const removeTrip = (slug = 'one') => call(deleteTrip, slug, 'DELETE', { slug })

async function photoStatuses(keys: string[]): Promise<number[]> {
  const responses = await Promise.all(
    keys.map((key) => call(getMedia, `media/${encodeURIComponent(key)}`, 'GET', { key: encodeURIComponent(key) })),
  )
  return responses.map((response) => response.status)
}

function photoRows(): unknown[] {
  return (t.raw.exec('SELECT r2_key FROM spot_images ORDER BY r2_key')[0]?.values ?? []).flat()
}

describe('deleting a region or trip with photos (SITE-108)', () => {
  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
    t.raw.run('PRAGMA foreign_keys = ON')
    t.raw.run("INSERT INTO trips (id, slug, title) VALUES ('trip-1', 'one', 'one'), ('trip-2', 'two', 'two')")
    t.raw.run("INSERT INTO regions (id, trip_id, slug, name) VALUES ('reg-1', 'trip-1', 'a', 'a'), ('reg-2', 'trip-1', 'b', 'b'), ('reg-3', 'trip-2', 'a', 'a')")
    t.raw.run(`INSERT INTO spots (id, region_id, name, bucket) VALUES
      ('spot-1', 'reg-1', 'a', 'visited'), ('spot-2', 'reg-1', 'b', 'saved'), ('spot-3', 'reg-2', 'c', 'visited'), ('spot-4', 'reg-3', 'd', 'visited')`)
    for (const key of ALL) t.raw.run('INSERT INTO spot_images (id, spot_id, r2_key) VALUES (?, ?, ?)', [key, key.split('/')[1], key])
    objects = new Set(ALL)
    brokenKeys = new Set()
    env = { DB: t.db, IMAGES: IMAGES as unknown as R2Bucket, ADMIN_SECRET: SECRET }
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const cases = [
    { what: 'region', remove: removeRegion, table: 'regions', gone: REGION_ONE, kept: [...REGION_TWO, ...OTHER_TRIP] },
    { what: 'trip', remove: removeTrip, table: 'trips', gone: [...REGION_ONE, ...REGION_TWO], kept: OTHER_TRIP },
  ]

  it.each(cases)('a $what delete removes its files, and other photos still open', async ({ remove, gone, kept }) => {
    expect(await photoStatuses(ALL)).toEqual(ALL.map(() => 200))
    expect((await remove()).status).toBe(200)
    expect(photoRows()).toEqual(kept)
    expect([...objects]).toEqual(kept)
    expect(await photoStatuses(gone)).toEqual(gone.map(() => 404))
    expect(await photoStatuses(kept)).toEqual(kept.map(() => 200))
  })

  it.each(cases)('a $what delete whose rows cannot be deleted keeps every file', async ({ remove, table }) => {
    t.raw.run(`CREATE TRIGGER refuse BEFORE DELETE ON ${table} BEGIN SELECT RAISE(ABORT, 'db down'); END`)
    expect((await remove()).status).toBe(500)
    expect(photoRows()).toEqual(ALL)
    expect([...objects]).toEqual(ALL)
  })

  it.each(cases)('a photo the store would not remove in a $what delete is logged and no longer opens', async ({ remove, kept }) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const stuck = REGION_ONE[0]
    brokenKeys.add(stuck)
    expect((await remove()).status).toBe(200)
    expect([...objects]).toEqual([stuck, ...kept])
    expect(JSON.stringify(log.mock.calls)).toContain(stuck)
    expect(await photoStatuses([stuck])).toEqual([404])
  })

  it.each([
    ['a region of another trip', () => removeRegion('two', 'reg-1')],
    ['an unknown region', () => removeRegion('one', 'reg-missing')],
    ['an unknown trip', () => removeTrip('missing')],
  ])('deleting %s answers 404 and keeps every file', async (_label, remove) => {
    expect((await remove()).status).toBe(404)
    expect(photoRows()).toEqual(ALL)
    expect([...objects]).toEqual(ALL)
  })
})
