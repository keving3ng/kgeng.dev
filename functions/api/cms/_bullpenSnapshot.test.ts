import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { onRequestPut } from './bullpen-snapshot'
import { onRequestGet } from '../bullpen-snapshot'

const SECRET = 'test-bullpen-publish-secret'
const ADMIN_SECRET = 'test-kevin-admin-secret'

const validSnapshot = {
  version: 1,
  generated_at: '2026-12-03T06:30:00Z',
  agents: [{ id: 'coord-1', role: 'coordinator', state: 'working', project: 'vivisualizer', since: '2026-12-03T06:00:00Z' }],
  projects: [{ key: 'vivisualizer', label: 'Vivisualizer', ready: 8, running: true, last_shipped_at: null }],
  totals: { shipped_24h: 1, runs_24h: 3, triaged_24h: 25 },
}

function installFakeCaches(): void {
  const store = new Map<string, Response>()
  vi.stubGlobal('caches', {
    default: {
      match: async (key: string) => store.get(key)?.clone(),
      put: async (key: string, res: Response) => {
        store.set(key, res)
      },
    },
  })
}

type Handler = (ctx: never) => Promise<Response>

function call(handler: Handler, request: Request, env: object): Promise<Response> {
  return handler({ request, env, params: {} } as never)
}

function putSnapshot(body: unknown, token = SECRET): Request {
  return new Request('https://kgeng.dev/api/cms/bullpen-snapshot', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

async function getSnapshot(env: object): Promise<{ status: number; body: unknown }> {
  const res = await call(onRequestGet as Handler, new Request('https://kgeng.dev/api/bullpen-snapshot'), env)
  return { status: res.status, body: await res.json() }
}

describe('bullpen snapshot routes', () => {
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

  it('GET returns a null snapshot before Bullpen pushes one', async () => {
    expect(await getSnapshot(env)).toEqual({ status: 200, body: { snapshot: null, receivedAt: null } })
  })

  it('PUT stores the snapshot and GET serves it', async () => {
    const res = await call(onRequestPut as Handler, putSnapshot(validSnapshot), env)
    expect(res.status).toBe(200)

    const { status, body } = await getSnapshot(env)
    expect(status).toBe(200)
    expect(body).toMatchObject({ snapshot: validSnapshot, receivedAt: expect.any(String) })
  })

  it('a later PUT replaces the earlier snapshot', async () => {
    await call(onRequestPut as Handler, putSnapshot(validSnapshot), env)
    const next = { ...validSnapshot, agents: [], totals: { shipped_24h: 9, runs_24h: 0, triaged_24h: 0 } }
    await call(onRequestPut as Handler, putSnapshot(next), env)
    expect((await getSnapshot(env)).body).toMatchObject({ snapshot: next })
  })

  it.each([
    ['a wrong secret', 'nope'],
    ["Kevin's admin secret", ADMIN_SECRET],
  ])('rejects %s with 401', async (_label, token) => {
    const res = await call(onRequestPut as Handler, putSnapshot(validSnapshot, token), env)
    expect(res.status).toBe(401)
  })

  it('rejects private fields with 400 and stores nothing', async () => {
    const leaky = { ...validSnapshot, agents: [{ ...validSnapshot.agents[0], ticketText: 'private' }] }
    const res = await call(onRequestPut as Handler, putSnapshot(leaky), env)
    expect(res.status).toBe(400)
    expect((await getSnapshot(env)).body).toEqual({ snapshot: null, receivedAt: null })
  })

  it('rejects invalid json with 400 and an oversized body with 413', async () => {
    expect((await call(onRequestPut as Handler, putSnapshot('{nope'), env)).status).toBe(400)
    const huge = { ...validSnapshot, padding: 'x'.repeat(17_000) }
    expect((await call(onRequestPut as Handler, putSnapshot(huge), env)).status).toBe(413)
  })

  it('GET never serves a stored row that fails the schema', async () => {
    t.raw.run("INSERT INTO bullpen_snapshot (id, snapshot, received_at) VALUES (1, ?, 'now')", [
      JSON.stringify({ ...validSnapshot, secret: 'leak' }),
    ])
    expect((await getSnapshot(env)).body).toEqual({ snapshot: null, receivedAt: null })
  })
})
