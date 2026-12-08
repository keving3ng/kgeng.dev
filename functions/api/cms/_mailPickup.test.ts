import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestGet } from './mail'
import { onRequestPost as ack } from './mail/[id]/ack'

const env = { ADMIN_SECRET: 'admin', BULLPEN_PUBLISH_SECRET: 'publish', BULLPEN_MAIL_SECRET: 'mail' }
let t: TestD1

function auth(token: string): HeadersInit {
  return { authorization: `Bearer ${token}` }
}

async function poll(query = '', token = 'mail', e: object = { ...env, DB: t.db }): Promise<{ status: number; body: { notes?: { id: string }[] } & Record<string, unknown> }> {
  const res = await onRequestGet({ request: new Request(`https://kgeng.dev/api/cms/mail${query}`, { headers: auth(token) }), env: e } as never)
  return { status: res.status, body: await res.json() }
}

async function ackNote(id: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const request = new Request(`https://kgeng.dev/api/cms/mail/${id}/ack`, {
    method: 'POST',
    headers: auth('mail'),
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const res = await ack({ request, env: { ...env, DB: t.db }, params: { id } } as never)
  return { status: res.status, body: await res.json() }
}

describe('bullpen mail pickup (GET /api/cms/mail, POST /api/cms/mail/:id/ack)', () => {
  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
    for (const [id, at] of [['b', '2026-12-08T10:00:00.000Z'], ['a', '2026-12-08T09:00:00.000Z'], ['c', '2026-12-08T11:00:00.000Z']]) {
      t.raw.run("INSERT INTO mail_notes (id, receipt_code, body, name, ip_hash, created_at) VALUES (?, ?, 'hi kevin', 'ana', 'hash', ?)", [id, `MR-${id}`, at])
    }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists pending notes oldest first, honours since and limit, and never returns the ip hash', async () => {
    const all = await poll()
    expect(all.status).toBe(200)
    expect(all.body.notes?.map((n) => n.id)).toEqual(['a', 'b', 'c'])
    expect(all.body.notes?.[0]).toEqual({ id: 'a', receipt_code: 'MR-a', body: 'hi kevin', name: 'ana', reply_to: null, created_at: '2026-12-08T09:00:00.000Z' })
    expect((await poll('?since=2026-12-08T09:00:00.000Z&limit=1')).body.notes?.map((n) => n.id)).toEqual(['b'])
  })

  it.each([
    ['a wrong secret', 'nope', env, 401],
    ["Kevin's admin secret", 'admin', env, 401],
    ['the publish secret', 'publish', env, 401],
    ['an unset mail secret', 'mail', { ...env, BULLPEN_MAIL_SECRET: undefined }, 503],
    ['a mail secret equal to the publish secret', 'publish', { ...env, BULLPEN_MAIL_SECRET: 'publish' }, 503],
    ['a mail secret equal to the admin secret', 'admin', { ...env, BULLPEN_MAIL_SECRET: 'admin' }, 503],
  ])('refuses %s', async (_label, token, e, status) => {
    const res = await poll('', token, { ...e, DB: t.db })
    expect(res.status).toBe(status)
    expect(res.body.notes).toBeUndefined()
  })

  it.each(['?since=yesterday', '?limit=0', '?limit=101'])('rejects bad query %s with 400', async (query) => {
    expect((await poll(query)).status).toBe(400)
  })

  it('ack delivers a note once: it leaves the poll and a retry changes nothing', async () => {
    const first = await ackNote('a')
    expect(first).toMatchObject({ status: 200, body: { id: 'a', status: 'delivered', label: 'ok', delivered_at: expect.any(String) } })
    const again = await ackNote('a', { label: 'spam' })
    expect(again.body).toEqual(first.body)
    expect((await poll()).body.notes?.map((n) => n.id)).toEqual(['b', 'c'])
  })

  it('ack with spam takes a note off the poll without marking it delivered', async () => {
    expect((await ackNote('b', { label: 'spam' })).body).toEqual({ id: 'b', status: 'picked_up', label: 'spam', delivered_at: null })
    expect((await poll()).body.notes?.map((n) => n.id)).toEqual(['a', 'c'])
  })

  it('ack rejects an unknown id with 404 and a bad label with 400', async () => {
    expect((await ackNote('nope')).status).toBe(404)
    expect((await ackNote('a', { label: 'urgent' })).status).toBe(400)
  })
})
