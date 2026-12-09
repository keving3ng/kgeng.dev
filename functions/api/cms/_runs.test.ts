import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestPost } from './runs'
import { onRequestGet } from '../runs'

const SECRET = 'test-runs-feed-secret'
const PUBLISH_SECRET = 'test-bullpen-publish-secret'
const env = (db: D1Database) => ({ DB: db, ADMIN_SECRET: 'test-admin', BULLPEN_PUBLISH_SECRET: PUBLISH_SECRET, RUNS_FEED_SECRET: SECRET })
type Handler = (ctx: never) => Promise<Response>
const call = (handler: Handler, request: Request, e: object): Promise<Response> => handler({ request, env: e, params: {} } as never)

const run = (id: string, startedAt: string, extra: object = {}) => ({ id, startedAt, meters: 5000, movingSeconds: 1800, speed: [2, 3, 4], ...extra })
const post = (runs: unknown[], token = SECRET): Request =>
  new Request('https://kgeng.dev/api/cms/runs', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ version: 1, runs }) })

async function getRuns(e: object): Promise<{ runs: { yearRuns: number; yearKm: number; runs: { title: string; shape: number[] }[] } | null }> {
  const res = await call(onRequestGet as Handler, new Request('https://kgeng.dev/api/runs'), e)
  return res.json() as never
}

describe('runs routes', () => {
  let t: TestD1

  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
  })

  afterEach(() => vi.unstubAllGlobals())

  it('stores runs and serves this year with a made-up title, never a name', async () => {
    const year = new Date().getFullYear()
    const res = await call(onRequestPost as Handler, post([run('a', `${year}-03-01T08:00:00`), run('b', `${year}-03-02T21:30:00`)]), env(t.db))
    expect(res.status).toBe(200)
    const { runs } = await getRuns(env(t.db))
    expect(runs).toMatchObject({ yearRuns: 2, yearKm: 10 })
    expect(runs?.runs.map(({ title }) => title)).toEqual(['night run, mar 2', 'morning run, mar 1'])
    expect(runs?.runs[0].shape).toHaveLength(72)
  })

  it('updates a run sent again, keeping its shape when no samples come with it', async () => {
    const year = new Date().getFullYear()
    await call(onRequestPost as Handler, post([run('a', `${year}-03-01T08:00:00`)]), env(t.db))
    await call(onRequestPost as Handler, post([run('a', `${year}-03-01T08:00:00`, { meters: 6000, speed: undefined })]), env(t.db))
    const { runs } = await getRuns(env(t.db))
    expect(runs).toMatchObject({ yearRuns: 1, yearKm: 6 })
    expect(runs?.runs).toHaveLength(1)
  })

  it('counts a run sent under a second id once', async () => {
    const year = new Date().getFullYear()
    await call(onRequestPost as Handler, post([run('20713571792', `${year}-03-01T08:00:00`)]), env(t.db))
    await call(onRequestPost as Handler, post([run('i220204046', `${year}-03-01T08:00:00`, { meters: 5100 })]), env(t.db))
    const { runs } = await getRuns(env(t.db))
    expect(runs).toMatchObject({ yearRuns: 1, yearKm: 5.1 })
  })

  it.each([
    ['a wrong secret', [run('a', '2026-03-01T08:00:00')], 'nope', 401],
    ['the blog publish secret', [run('a', '2026-03-01T08:00:00')], PUBLISH_SECRET, 401],
    ['a name', [run('a', '2026-03-01T08:00:00', { name: 'with dana' })], SECRET, 400],
    ['heart rate', [run('a', '2026-03-01T08:00:00', { heartRate: [150] })], SECRET, 400],
    ['a bad time', [run('a', 'yesterday')], SECRET, 400],
  ])('refuses %s', async (_name, runs, token, status) => {
    const res = await call(onRequestPost as Handler, post(runs, token), env(t.db))
    expect(res.status).toBe(status)
  })

  it('still serves runs when a stored shape is corrupt', async () => {
    const year = new Date().getFullYear()
    await call(onRequestPost as Handler, post([run('a', `${year}-03-01T08:00:00`), run('b', `${year}-03-02T08:00:00`)]), env(t.db))
    await t.db.prepare("UPDATE runs SET shape = '[0.1, not json' WHERE id = 'b'").run()
    const res = await call(onRequestGet as Handler, new Request('https://kgeng.dev/api/runs'), env(t.db))
    expect(res.status).toBe(200)
    const { runs } = (await res.json()) as { runs: { yearRuns: number } }
    expect(runs.yearRuns).toBe(2)
  })

  it('serves null before any run arrives', async () => {
    expect((await getRuns(env(t.db))).runs).toBeNull()
  })
})
