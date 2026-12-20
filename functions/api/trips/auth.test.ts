import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestPost } from './auth'
import type { TripsEnv } from './_helpers'

const SECRET = 'correct-horse'

const WRONG = `Bearer ${'x'.repeat(SECRET.length)}`
const RIGHT = `Bearer ${SECRET}`
const FAILURE_WINDOW_MS = 15 * 60 * 1000

function login(authorization: string | null, env: TripsEnv = { ADMIN_SECRET: SECRET }, ip = '198.51.100.1', query = ''): Promise<Response> {
  const headers: Record<string, string> = { 'CF-Connecting-IP': ip }
  if (authorization !== null) headers.Authorization = authorization
  const request = new Request(`https://kgeng.dev/api/trips/auth${query}`, { method: 'POST', headers })
  return (onRequestPost as (ctx: never) => Promise<Response>)({ request, env } as never)
}

describe('POST /api/trips/auth admin guard', () => {
  beforeEach(() => installFakeCaches())
  afterEach(() => vi.unstubAllGlobals())

  it('accepts the right bearer token without a database binding', async () => {
    const res = await login(`Bearer ${SECRET}`)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
  })

  it.each([
    ['a missing header', null],
    ['a token without the Bearer scheme', SECRET],
    ['an empty bearer token', 'Bearer   '],
    ['a wrong token of the same length', `Bearer ${'x'.repeat(SECRET.length)}`],
    ['a prefix of the token', `Bearer ${SECRET.slice(0, -1)}`],
    ['the token with extra characters', `Bearer ${SECRET}!`],
  ])('rejects %s with 401', async (_label, authorization) => {
    const res = await login(authorization)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'invalid passcode' })
  })

  it('returns 503 and accepts no token when ADMIN_SECRET is not configured', async () => {
    expect((await login('Bearer ', {})).status).toBe(503)
    expect((await login(`Bearer ${SECRET}`, {})).status).toBe(503)
  })

  it('returns 429 once one address passes the rate limit, even when the query string changes each time', async () => {
    for (let i = 0; i < 60; i++) expect((await login(RIGHT, undefined, '198.51.100.9', `?n=${i}`)).status).toBe(200)
    const limited = await login(RIGHT, undefined, '198.51.100.9', '?n=fresh')
    expect([limited.status, limited.headers.get('Retry-After')]).toEqual([429, '60'])
    expect((await login(RIGHT, undefined, '198.51.100.10')).status).toBe(200)
  })
})

describe('POST /api/trips/auth wrong-passcode lockout', () => {
  beforeEach(() => void (installFakeCaches(), vi.useFakeTimers()))
  afterEach(() => void (vi.useRealTimers(), vi.unstubAllGlobals(), vi.restoreAllMocks()))

  it('locks an address out with 429 and Retry-After on the sixth wrong passcode in 15 minutes, whatever the query', async () => {
    for (let i = 0; i < 4; i++) expect((await login(WRONG, undefined, undefined, `?try=${i}`)).status).toBe(401)
    expect((await login(RIGHT)).status).toBe(200)
    expect((await login(WRONG, undefined, undefined, '?try=4')).status).toBe(401)
    const sixth = await login(WRONG, undefined, undefined, '?try=5')
    expect([sixth.status, sixth.headers.get('Retry-After')]).toEqual([429, '900'])
    vi.advanceTimersByTime(FAILURE_WINDOW_MS / 3)
    const right = await login(RIGHT)
    expect([right.status, right.headers.get('Retry-After')]).toEqual([429, '600'])
    expect((await login(RIGHT, undefined, '198.51.100.2')).status).toBe(200)
    vi.advanceTimersByTime((FAILURE_WINDOW_MS * 2) / 3)
    expect((await login(RIGHT)).status).toBe(200)
  })

  it('refuses the sign-in with 429 when the attempt counter cannot be read', async () => {
    vi.stubGlobal('caches', { default: { match: async () => { throw new Error('cache down') }, put: async () => {} } })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect((await login(RIGHT)).status).toBe(429)
  })
})
