import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from './_testing/sqliteD1'
import { installFakeCaches } from './_testing/fakeCaches'
import { onRequestPost, type MailEnv } from './mail'

const IP = '203.0.113.7'
const valid = { body: 'hi kevin, loved the bullpen page', name: 'ana', reply_to: 'ana@example.com', website: '', elapsed_ms: 9000, turnstile_token: 'ok' }

function send(body: unknown, ip = IP): Promise<Response> {
  const request = new Request('https://kgeng.dev/api/mail', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'CF-Connecting-IP': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
  return onRequestPost({ request, env } as never)
}

let t: TestD1
let env: MailEnv

function rows(): Record<string, unknown>[] {
  const res = t.raw.exec('SELECT * FROM mail_notes ORDER BY created_at')
  if (!res.length) return []
  return res[0].values.map((v) => Object.fromEntries(res[0].columns.map((c, i) => [c, v[i]])))
}

function seed(count: number, ipHash: string, createdAt: string): void {
  for (let i = 0; i < count; i++) {
    t.raw.run("INSERT INTO mail_notes (id, receipt_code, body, ip_hash, created_at) VALUES (?, ?, 'x', ?, ?)", [
      `seed-${ipHash}-${i}`, `MR-S${ipHash}${i}`, ipHash, createdAt,
    ])
  }
}

describe('POST /api/mail', () => {
  beforeEach(async () => {
    installFakeCaches()
    vi.stubGlobal('fetch', async (_url: string, init: { body: FormData }) =>
      Response.json({ success: init.body.get('response') === 'ok' }))
    t = await createTestD1()
    env = { DB: t.db, TURNSTILE_SECRET_KEY: 'turnstile-secret', MAIL_IP_SALT: 'salt' }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stores a valid note with a receipt code and a salted ip hash, never the raw ip', async () => {
    const res = await send({ ...valid, body: '  line one\r\nline\u0000\u001f\u007f two\tend  ' })
    expect(res.status).toBe(201)
    const { receipt } = (await res.json()) as { receipt: string }
    expect(receipt).toMatch(/^MR-[2-9A-HJ-NP-Z]{4}$/)

    const [row] = rows()
    expect(row).toMatchObject({ receipt_code: receipt, body: 'line one\nline two\tend', name: 'ana', reply_to: 'ana@example.com', status: 'received' })
    expect(row.ip_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(row)).not.toContain(IP)
  })

  it.each([
    ['not json', '{nope'],
    ['an empty note', { ...valid, body: '   ' }],
    ['a note over 2,000 characters', { ...valid, body: 'x'.repeat(2001) }],
    ['a name over 80 characters', { ...valid, name: 'x'.repeat(81) }],
    ['a reply-to over 200 characters', { ...valid, reply_to: 'x'.repeat(201) }],
    ['more than 3 links', { ...valid, body: 'http://a.io https://b.io www.c.io', reply_to: 'https://d.io' }],
    ['a missing turnstile token', { ...valid, turnstile_token: undefined }],
    ['a missing elapsed_ms', { ...valid, elapsed_ms: undefined }],
  ])('rejects %s with 400 and stores nothing', async (_label, body) => {
    expect((await send(body)).status).toBe(400)
    expect(rows()).toEqual([])
  })

  it('accepts exactly 2,000 characters and 3 links', async () => {
    expect((await send({ ...valid, body: 'x'.repeat(2000) })).status).toBe(201)
    expect((await send({ ...valid, body: 'http://a.io https://b.io www.c.io' })).status).toBe(201)
  })

  it.each([
    ['the honeypot is filled', { ...valid, website: 'spam.example' }],
    ['it is sent under 3 s after the form opened', { ...valid, elapsed_ms: 1200 }],
  ])('silently drops a note when %s (looks like success, stores nothing)', async (_label, body) => {
    const res = await send(body)
    expect(res.status).toBe(201)
    expect(rows()).toEqual([])
  })

  it('rejects a failed turnstile check with 403 and stores nothing', async () => {
    expect((await send({ ...valid, turnstile_token: 'bad' })).status).toBe(403)
    expect(rows()).toEqual([])
  })

  it.each(['TURNSTILE_SECRET_KEY', 'MAIL_IP_SALT', 'DB'] as const)('answers 503 while %s is unset', async (key) => {
    env = { ...env, [key]: undefined }
    expect((await send(valid)).status).toBe(503)
  })

  it('allows 3 notes per ip per hour, then 429; another ip still gets through', async () => {
    for (let i = 0; i < 3; i++) expect((await send(valid)).status).toBe(201)
    expect((await send(valid)).status).toBe(429)
    expect((await send(valid, '198.51.100.1')).status).toBe(201)
  })

  it('allows 10 notes per ip per day', async () => {
    await send(valid)
    const ipHash = rows()[0].ip_hash as string
    seed(9, ipHash, new Date(Date.now() - 3 * 3_600_000).toISOString())
    expect((await send(valid)).status).toBe(429)
  })

  it('says the mail room is full after 200 notes site-wide in a day', async () => {
    seed(200, 'someone-else', new Date(Date.now() - 60_000).toISOString())
    const res = await send(valid)
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: 'the mail room is full today' })
  })

  it('forgets ip hashes older than 30 days, keeping the notes', async () => {
    seed(1, 'old', new Date(Date.now() - 31 * 86_400_000).toISOString())
    await send(valid)
    expect(rows().map((r) => r.ip_hash === null)).toEqual([true, false])
  })
})
