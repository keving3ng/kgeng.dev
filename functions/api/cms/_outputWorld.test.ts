import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { installFakeCaches } from '../_testing/fakeCaches'
import { PUBLIC_PROJECT_NAMES } from '../../../src/lib/outputCity/publicNames'
import { onRequestPost } from './output-world'
import { onRequestGet } from '../output-world'

const SECRET = 'test-bullpen-publish-secret'
const ADMIN_SECRET = 'test-kevin-admin-secret'
const SEEDED_CHANGES = 308

type Handler = (ctx: never) => Promise<Response>

interface WorldBody {
  world: {
    tiles: { id: number; project: string | null; day: string; q: number; r: number }[]
    totals: { changes: number; days: number }
    streaks: { current: number; best: number }
  } | null
}

function call(handler: Handler, request: Request, env: object): Promise<Response> {
  return handler({ request, env, params: {} } as never)
}

function post(changes: unknown[], token = SECRET, extra: object = {}): Request {
  const body = JSON.stringify({ version: 1, generated_at: '2026-12-08T10:00:00Z', changes, ...extra })
  return new Request('https://kgeng.dev/api/cms/output-world', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body,
  })
}

async function getWorld(env: object): Promise<WorldBody> {
  const res = await call(onRequestGet as Handler, new Request('https://kgeng.dev/api/output-world'), env)
  return (await res.json()) as WorldBody
}

describe('output world routes', () => {
  let t: TestD1
  let env: { DB: D1Database; ADMIN_SECRET: string; BULLPEN_PUBLISH_SECRET: string }

  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
    env = { DB: t.db, ADMIN_SECRET, BULLPEN_PUBLISH_SECRET: SECRET }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('serves the seeded history, with only approved project keys and day dates', async () => {
    const { world } = await getWorld(env)
    expect(world?.tiles).toHaveLength(SEEDED_CHANGES)
    expect(world?.totals.changes).toBe(SEEDED_CHANGES)
    for (const tile of world?.tiles ?? []) {
      expect(tile.project === null || PUBLIC_PROJECT_NAMES.has(tile.project)).toBe(true)
      expect(tile.day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
    expect(Object.keys(world?.tiles[0] ?? {}).sort()).toEqual(['day', 'id', 'project', 'q', 'r'])
  })

  it('serves a null world on an empty map', async () => {
    t.raw.run('DELETE FROM output_world_tiles')
    expect((await getWorld(env)).world).toBeNull()
  })

  it('POST adds tiles for new changes and never moves the tiles already placed', async () => {
    const before = (await getWorld(env)).world?.tiles ?? []
    const res = await call(onRequestPost as Handler, post([...before.map(({ project, day }) => ({ project, day })), { project: 'overpour', day: '2026-12-09' }]), env)
    expect(await res.json()).toMatchObject({ ok: true, added: 1, total: SEEDED_CHANGES + 1 })
    const after = (await getWorld(env)).world?.tiles ?? []
    expect(after.slice(0, SEEDED_CHANGES)).toEqual(before)
    expect(after[SEEDED_CHANGES]).toMatchObject({ project: 'overpour', day: '2026-12-09' })
  })

  it('POST of a history that is already placed adds nothing', async () => {
    const before = (await getWorld(env)).world?.tiles ?? []
    const res = await call(onRequestPost as Handler, post(before.map(({ project, day }) => ({ project, day }))), env)
    expect(await res.json()).toMatchObject({ added: 0, total: SEEDED_CHANGES })
  })

  it('SITE-90: POST still lands new changes once the first 16 rings are full, and a repeat adds nothing', async () => {
    const names = [null, ...PUBLIC_PROJECT_NAMES]
    t.raw.run('DELETE FROM output_world_tiles')
    for (let q = -16, n = 0; q <= 16; q++) {
      for (let r = Math.max(-16, -q - 16); r <= Math.min(16, -q + 16); r++) {
        if (![[0, 0], [-1, 0], [0, -1], [1, -1]].some(([a, b]) => a === q && b === r)) {
          t.raw.run('INSERT INTO output_world_tiles (project, day, q, r) VALUES (?, ?, ?, ?)', [names[n++ % names.length], '2026-12-16', q, r])
        }
      }
    }
    const before = (await getWorld(env)).world?.tiles ?? []
    const history = [...before.map(({ project, day }) => ({ project, day })), { project: 'kgeng-dev', day: '2026-12-19' }]
    for (const added of [1, 0]) {
      const res = await call(onRequestPost as Handler, post(history), env)
      expect(await res.json()).toEqual({ ok: true, added, total: 814 })
    }
    const after = (await getWorld(env)).world?.tiles ?? []
    expect(after.slice(0, 813)).toEqual(before)
    expect(after[813]).toMatchObject({ project: 'kgeng-dev', day: '2026-12-19' })
    expect(Math.max(Math.abs(after[813].q), Math.abs(after[813].r), Math.abs(after[813].q + after[813].r))).toBe(17)
    expect(new Set(after.map(({ q, r }) => `${q},${r}`)).size).toBe(814)
    expect(after.every((tile) => tile.project === null || PUBLIC_PROJECT_NAMES.has(tile.project))).toBe(true)
  })

  it('SITE-90: two overlapping full-history POSTs both succeed and each change lands once', async () => {
    const history = ((await getWorld(env)).world?.tiles ?? []).map(({ project, day }) => ({ project, day }))
    const mine = { project: 'kgeng-dev', day: '2026-12-19' }
    const responses = await Promise.all([post([...history, mine]), post([...history, { project: null, day: '2026-12-18' }, mine])].map((req) => call(onRequestPost as Handler, req, env)))
    expect(responses.map((res) => res.status)).toEqual([200, 200])
    const after = (await getWorld(env)).world?.tiles ?? []
    expect(after.filter((tile) => tile.day >= '2026-12-18').map(({ project, day }) => ({ project, day }))).toEqual([mine, { project: null, day: '2026-12-18' }])
    expect(new Set(after.map(({ q, r }) => `${q},${r}`)).size).toBe(after.length)
  })

  it('SITE-90: a POST whose map changed before it stored places again instead of doubling a change', async () => {
    const history = ((await getWorld(env)).world?.tiles ?? []).map(({ project, day }) => ({ project, day }))
    const batch = t.db.batch.bind(t.db)
    let raced = false
    const racing = Object.assign(Object.create(t.db), {
      batch: (statements: D1PreparedStatement[]) => {
        if (!raced) t.raw.run("INSERT INTO output_world_tiles (project, day, q, r) VALUES ('bullpen', '2026-12-19', 40, 40)")
        raced = true
        return batch(statements)
      },
    })
    const res = await call(onRequestPost as Handler, post([...history, { project: 'bullpen', day: '2026-12-19' }]), { ...env, DB: racing })
    expect(await res.json()).toEqual({ ok: true, added: 0, total: SEEDED_CHANGES + 1 })
    expect((await getWorld(env)).world?.totals.changes).toBe(SEEDED_CHANGES + 1)
  })

  it('SITE-90: a full history with boardroom lands by name, and a replay adds nothing', async () => {
    const history = [...((await getWorld(env)).world?.tiles ?? []).map(({ project, day }) => ({ project, day })), { project: 'boardroom', day: '2026-12-20' }]
    for (const added of [1, 0]) expect(await (await call(onRequestPost as Handler, post(history), env)).json()).toEqual({ ok: true, added, total: SEEDED_CHANGES + 1 })
    expect((await getWorld(env)).world?.tiles.filter((tile) => tile.project === 'boardroom').map(({ day }) => day)).toEqual(['2026-12-20'])
  })

  it.each([
    ['no secret', ''],
    ['a wrong secret', 'nope'],
    ["Kevin's admin secret", ADMIN_SECRET],
  ])('POST rejects %s with 401', async (_label, token) => {
    expect((await call(onRequestPost as Handler, post([{ project: null, day: '2026-12-09' }], token), env)).status).toBe(401)
  })

  it('POST rejects private detail with 400 and stores nothing', async () => {
    const leaky = post([{ project: 'workbench', day: '2026-12-09', ticket: 'some ticket' }])
    expect((await call(onRequestPost as Handler, leaky, env)).status).toBe(400)
    const unlisted = post([{ project: 'not-on-the-list', day: '2026-12-09' }])
    expect((await call(onRequestPost as Handler, unlisted, env)).status).toBe(400)
    expect((await getWorld(env)).world?.totals.changes).toBe(SEEDED_CHANGES)
  })

  it('POST rejects invalid json with 400 and an oversized body with 413', async () => {
    const broken = new Request('https://kgeng.dev/api/cms/output-world', { method: 'POST', headers: { authorization: `Bearer ${SECRET}` }, body: '{nope' })
    expect((await call(onRequestPost as Handler, broken, env)).status).toBe(400)
    const huge = post([], SECRET, { padding: 'x'.repeat(270_000) })
    expect((await call(onRequestPost as Handler, huge, env)).status).toBe(413)
  })

  it('the database refuses to move a placed tile', () => {
    expect(() => t.raw.run('UPDATE output_world_tiles SET q = 99 WHERE id = 1')).toThrow()
  })

  it('GET shows a project that is no longer approved as unnamed land', async () => {
    t.raw.run("UPDATE output_world_tiles SET id = id WHERE 0")
    t.raw.run("INSERT INTO output_world_tiles (project, day, q, r) VALUES ('retired-project', '2026-12-09', 60, 60)")
    const last = (await getWorld(env)).world?.tiles.at(-1)
    expect(last).toMatchObject({ project: null, day: '2026-12-09' })
  })
})
