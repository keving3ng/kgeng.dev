import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestGet } from './inbox'
import { onRequestDelete, onRequestPatch } from './inbox/[id]'

const env = { ADMIN_SECRET: 'admin', BULLPEN_PUBLISH_SECRET: 'publish', BULLPEN_MAIL_SECRET: 'mail' }
const DAY = 86_400_000
let t: TestD1

type Body = { notes?: Record<string, unknown>[]; note?: Record<string, unknown> } & Record<string, unknown>

async function call(handler: typeof onRequestGet, method: string, id = '', body?: unknown, token = 'admin'): Promise<{ status: number; body: Body }> {
  const request = new Request(`https://kgeng.dev/api/cms/inbox${id ? `/${id}` : ''}`, {
    method,
    headers: { authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const res = await handler({ request, env: { ...env, DB: t.db }, params: { id } } as never)
  return { status: res.status, body: await res.json() }
}

const list = (token?: string) => call(onRequestGet, 'GET', '', undefined, token)
const patch = (id: string, body: unknown) => call(onRequestPatch as never, 'PATCH', id, body)
const ids = async () => (await list()).body.notes?.map((n) => n.id)

function insert(id: string, status: string, createdDaysAgo: number, deliveredDaysAgo: number | null, starred = 0) {
  const ago = (d: number) => new Date(Date.now() - d * DAY).toISOString()
  t.raw.run(
    "INSERT INTO mail_notes (id, receipt_code, body, ip_hash, status, created_at, delivered_at, starred) VALUES (?, ?, '<b>hi</b>', 'hash', ?, ?, ?, ?)",
    [id, `MR-${id}`, status, ago(createdDaysAgo), deliveredDaysAgo === null ? null : ago(deliveredDaysAgo), starred],
  )
}

describe("kevin's mail inbox (GET /api/cms/inbox, PATCH/DELETE /api/cms/inbox/:id)", () => {
  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
    insert('new', 'delivered', 1, 1)
    insert('old', 'delivered', 200, 190)
    insert('old-starred', 'read', 200, 190, 1)
    insert('old-spam', 'picked_up', 190, null)
    insert('old-waiting', 'received', 201, null)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists newest first without the ip hash, after deleting unstarred handled notes past 180 days', async () => {
    const res = await list()
    expect(res.status).toBe(200)
    expect(res.body.notes?.map((n) => n.id)).toEqual(['new', 'old-starred', 'old-waiting'])
    expect(res.body.notes?.[0]).toMatchObject({ body: '<b>hi</b>', starred: false, status: 'delivered', read_at: null })
    expect(res.body.notes?.[0]).not.toHaveProperty('ip_hash')
  })

  it('SITE-103: a note read before pickup is kept 180 days from arrival, or from delivery once delivered', async () => {
    t.raw.run('DELETE FROM mail_notes')
    insert('read-179', 'read', 179, null)
    insert('read-181', 'read', 181, null)
    insert('archived-181', 'archived', 181, null)
    insert('delivered-late', 'read', 200, 179)
    expect(await ids()).toEqual(['read-179', 'delivered-late'])
  })

  it.each([
    ['501 newer notes', 501, 501, true],
    ['500 newer notes', 500, 501, false],
    ['499 newer notes', 499, 500, false],
  ])('SITE-102: keeps an old starred note behind %s and says whether older notes were left out', async (_label, newer, listed, omitted) => {
    t.raw.run('DELETE FROM mail_notes')
    insert('kept', 'read', 100, 100, 1)
    t.raw.run('BEGIN')
    for (let i = 0; i < newer; i++) insert(`n${i}`, 'delivered', 1 + i / 10, 1)
    t.raw.run('COMMIT')

    const { body } = await list()
    expect(body.notes).toHaveLength(listed)
    expect(body.notes?.[0]?.id).toBe('n0')
    expect(body.notes?.at(-1)).toMatchObject({ id: 'kept', starred: true })
    expect(body.notes?.some((n) => n.id === 'n500')).toBe(false)
    expect(body.older_omitted).toBe(omitted)
  })

  it.each([['the bullpen mail secret', 'mail'], ['the publish secret', 'publish'], ['a wrong secret', 'nope']])(
    'refuses %s with 401',
    async (_label, token) => {
      const res = await list(token)
      expect(res.status).toBe(401)
      expect(res.body.notes).toBeUndefined()
    },
  )

  it('reads, stars, archives and unarchives a note', async () => {
    const read = await patch('new', { read: true, starred: true })
    expect(read.body.note).toMatchObject({ status: 'read', starred: true, read_at: expect.any(String) })
    expect((await patch('new', { archived: true })).body.note).toMatchObject({ status: 'archived' })
    expect((await patch('new', { archived: false, starred: false })).body.note).toMatchObject({ status: 'read', starred: false, read_at: read.body.note?.read_at })
  })

  it.each([[{}], [{ starred: 'yes' }], [{ read: false }], [{ status: 'read' }], [[]]])('rejects bad update %j with 400', async (body) => {
    expect((await patch('new', body)).status).toBe(400)
  })

  it('deletes a note for good and 404s on unknown ids', async () => {
    expect((await call(onRequestDelete as never, 'DELETE', 'new')).status).toBe(200)
    expect(await ids()).toEqual(['old-starred', 'old-waiting'])
    expect((await call(onRequestDelete as never, 'DELETE', 'new')).status).toBe(404)
    expect((await patch('nope', { starred: true })).status).toBe(404)
  })
})
