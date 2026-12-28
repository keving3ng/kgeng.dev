import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestGet as getWorld } from '../output-world'
import { onRequestPost } from './output-world/details'
import { onRequestGet } from './output-world/tiles/[id]'

const DAY = '2026-12-09'
const secrets = { ADMIN_SECRET: 'admin', BULLPEN_PUBLISH_SECRET: 'publish', BULLPEN_MAIL_SECRET: 'mail', RUNS_FEED_SECRET: 'runs' }

type Reply = { status: number; body: Record<string, unknown>; headers: Headers }

let t: TestD1

async function send(handler: unknown, path: string, token: string, body?: string, id = ''): Promise<Reply> {
  const request = new Request(`https://kgeng.dev/api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body,
  })
  const res = await (handler as (ctx: unknown) => Promise<Response>)({ request, env: { ...secrets, DB: t.db }, params: { id } })
  return { status: res.status, body: (await res.json()) as Record<string, unknown>, headers: res.headers }
}

const change = (ref: string, n: number, extra: object = {}) => ({
  ref,
  tile: { project: 'overpour', day: DAY, n },
  project: 'pour',
  title: `Title of ${ref}`,
  why: 'so nobody waits',
  who: 'claude-mac',
  usage: { claude_cost_usd: 1.5 },
  ...extra,
})
const feed = (changes: unknown[], generated_at = '2026-12-09T10:00:00.000Z') => JSON.stringify({ version: 1, generated_at, changes })
const post = (body: string, token = 'publish') => send(onRequestPost, '/cms/output-world/details', token, body)
const tile = (id: number | string, token = 'admin') => send(onRequestGet, `/cms/output-world/tiles/${id}`, token, undefined, String(id))
const refAt = async (id: number) => ((await tile(id)).body.detail as { ref: string } | null)?.ref

describe('SITE-46: private world details', () => {
  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
    t.raw.run('DELETE FROM output_world_tiles')
    const tiles: [number, string | null][] = [[501, 'overpour'], [502, null], [503, 'overpour'], [504, null]]
    for (const [id, project] of tiles) {
      t.raw.run('INSERT INTO output_world_tiles (id, project, day, q, r) VALUES (?, ?, ?, ?, 50)', [id, project, DAY, id])
    }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows Kevin the change behind each tile, counting n among tiles of the same project and day', async () => {
    const hidden = change('S-1', 1, { tile: { project: null, day: DAY, n: 1 }, project: 'secret-project', title: null, why: null, who: null, usage: { claude_cost_usd: null } })
    expect(await post(feed([change('P-1', 0), change('P-2', 1), hidden]))).toMatchObject({ status: 200, body: { ok: true, stored: 3 } })
    const second = await tile(503)
    expect(second.headers.get('cache-control')).toBe('no-store')
    expect(second.body).toEqual({
      detail: { ref: 'P-2', project: 'pour', title: 'Title of P-2', why: 'so nobody waits', who: 'claude-mac', usage: { claude_cost_usd: 1.5 } },
    })
    expect(await refAt(501)).toBe('P-1')
    expect((await tile(504)).body.detail).toMatchObject({ ref: 'S-1', project: 'secret-project', title: null, usage: { claude_cost_usd: null } })
    expect((await tile(502)).body).toEqual({ detail: null })
  })

  it('updates a change by ref, ignores an older send, and lets the newest claim on a tile win', async () => {
    await post(feed([change('P-1', 0), change('P-2', 1)]))
    await post(feed([change('P-1', 1, { title: 'moved' })], '2026-12-09T11:00:00Z'))
    await post(feed([change('P-1', 0, { title: 'late' })], '2026-12-09T09:00:00Z'))
    expect((await tile(503)).body.detail).toMatchObject({ ref: 'P-1', title: 'moved' })
    expect((await tile(501)).body.detail).toBeNull()
  })

  it.each(['', 'nope', 'publish', 'mail', 'runs'])('reading a tile with secret "%s" is refused and says nothing', async (token) => {
    await post(feed([change('P-1', 0)]))
    const res = await tile(501, token)
    expect(res.status).toBe(401)
    expect(JSON.stringify(res.body)).not.toContain('P-1')
  })

  it.each(['', 'nope', 'admin', 'mail', 'runs'])('sending details with secret "%s" is refused', async (token) => {
    expect((await post(feed([change('P-1', 0)]), token)).status).toBe(401)
    expect((await tile(501)).body.detail).toBeNull()
  })

  it('never puts private text in the public world', async () => {
    await post(feed([change('P-1', 0, { title: 'private-words', tile: { project: null, day: DAY, n: 0 }, project: 'secret-project' })]))
    const res = await send(getWorld, '/output-world', '')
    expect(res.status).toBe(200)
    expect(JSON.stringify(res.body)).not.toMatch(/private-words|secret-project|P-1|claude-mac|nobody/)
  })

  it.each([
    ['an unknown field', feed([change('P-1', 0, { notes: 'x' })])],
    ['an unknown usage field', feed([change('P-1', 0, { usage: { claude_cost_usd: 1, tokens: 2 } })])],
    ['an unapproved tile project', feed([change('P-1', 0, { tile: { project: 'secret-project', day: DAY, n: 0 } })])],
    ['a negative n', feed([change('P-1', -1)])],
    ['an empty ref', feed([change('', 0)])],
    ['a title that is not text', feed([change('P-1', 0, { title: 5 })])],
    ['a negative cost', feed([change('P-1', 0, { usage: { claude_cost_usd: -1 } })])],
    ['more than 100 changes', feed(Array.from({ length: 101 }, (_, n) => change(`P-${n}`, n)))],
    ['broken json', '{nope'],
  ])('rejects %s with 400 and stores nothing', async (_label, body) => {
    expect((await post(body)).status).toBe(400)
    expect(t.raw.exec('SELECT COUNT(*) FROM output_world_details')[0]?.values).toEqual([[0]])
  })

  it('answers 413 to an oversized body and 404 to a tile that does not exist', async () => {
    expect((await post(feed([change('P-1', 0, { why: 'x'.repeat(1_100_000) })]))).status).toBe(413)
    expect((await tile(999)).status).toBe(404)
    expect((await tile('1%20or%201')).status).toBe(404)
  })

  it('says the database needs an update, not that nothing shipped, before migration 0015', async () => {
    t.raw.run('DROP TABLE output_world_details')
    for (const res of [await post(feed([change('P-1', 0)])), await tile(501)]) {
      expect(res.status).toBe(503)
      expect(res.body.error).toContain('migration 0015')
    }
  })
})
