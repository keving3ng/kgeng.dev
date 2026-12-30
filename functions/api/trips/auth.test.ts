import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeCaches } from '../_testing/fakeCaches'
import { createTestD1 } from '../_testing/sqliteD1'
import { API_CONFIG } from '../config'
import { onRequestPost } from './auth'
import type { TripsEnv } from './_helpers'

const SECRET = 'correct-horse'

const WRONG = `Bearer ${'x'.repeat(SECRET.length)}`
const RIGHT = `Bearer ${SECRET}`
const FAILURE_WINDOW_MS = 15 * 60 * 1000

let db: D1Database

async function setup(): Promise<void> {
  installFakeCaches()
  db = (await createTestD1()).db
}

function login(authorization: string | null, env: TripsEnv = { ADMIN_SECRET: SECRET, DB: db }, ip = '198.51.100.1', query = ''): Promise<Response> {
  const headers: Record<string, string> = { 'CF-Connecting-IP': ip }
  if (authorization !== null) headers.Authorization = authorization
  const request = new Request(`https://kgeng.dev/api/trips/auth${query}`, { method: 'POST', headers })
  return (onRequestPost as (ctx: never) => Promise<Response>)({ request, env } as never)
}

describe('POST /api/trips/auth admin guard', () => {
  beforeEach(setup)
  afterEach(() => vi.unstubAllGlobals())

  it('accepts the right bearer token', async () => {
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

  it('refuses the sign-in with 503 when there is no store to count attempts in', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect((await login(RIGHT, { ADMIN_SECRET: SECRET })).status).toBe(503)
    vi.restoreAllMocks()
  })

  it('returns 429 once one address passes the rate limit, even when the query string changes each time', async () => {
    for (let i = 0; i < 60; i++) expect((await login(RIGHT, undefined, '198.51.100.9', `?n=${i}`)).status).toBe(200)
    const limited = await login(RIGHT, undefined, '198.51.100.9', '?n=fresh')
    expect([limited.status, limited.headers.get('Retry-After')]).toEqual([429, '60'])
    expect((await login(RIGHT, undefined, '198.51.100.10')).status).toBe(200)
  })
})

describe('POST /api/trips/auth wrong-passcode lockout', () => {
  beforeEach(async () => {
    await setup()
    vi.useFakeTimers()
  })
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

  it.each([
    ['one address', () => '198.51.100.7'],
    ['one IPv6 /64', (attempt: number) => `2001:db8:1:1::${(attempt + 1).toString(16)}`],
  ])('checks only the allowed wrong passcodes when %s sends them all at once, then refuses the right one', async (_label, ip) => {
    const responses = await Promise.all(
      Array.from({ length: 20 }, (_unused, attempt) => login(WRONG, undefined, ip(attempt))),
    )
    expect(responses.filter((res) => res.status === 401)).toHaveLength(API_CONFIG.AUTH_FAILURES.MAX_FAILURES)
    expect((await login(RIGHT, undefined, ip(20))).status).toBe(429)
  })

  it('counts an IPv6 address written short or long as the same /64, and another /64 separately', async () => {
    for (let i = 0; i < 5; i++) await login(WRONG, undefined, '2001:db8::1')
    expect((await login(RIGHT, undefined, '2001:0db8:0000:0000:ffff::2')).status).toBe(429)
    expect((await login(RIGHT, undefined, '2001:db8:0:1::1')).status).toBe(200)
  })

  it('locks sign-in site-wide, saying so, after wrong passcodes spread over many addresses', async () => {
    const responses = await Promise.all(
      Array.from({ length: 40 }, (_unused, i) => login(WRONG, undefined, `203.0.113.${i}`)),
    )
    expect(responses.filter((res) => res.status === 401)).toHaveLength(API_CONFIG.AUTH_FAILURES.MAX_SITE_FAILURES)
    const owner = await login(RIGHT)
    expect(owner.status).toBe(429)
    expect(await owner.json()).toEqual({
      error: 'sign-in locked: too many wrong passcodes across the site. try again in 15 min',
    })
    vi.advanceTimersByTime(FAILURE_WINDOW_MS)
    expect((await login(RIGHT)).status).toBe(200)
  })

  it('does not count correct or missing passcodes toward either limit', async () => {
    for (let i = 0; i < 40; i++) {
      expect((await login(RIGHT)).status).toBe(200)
      expect((await login(null, undefined, `203.0.113.${i}`)).status).toBe(401)
    }
  })

  it.each([
    ['ten at once', 0, 10],
    ['two at once after four typos', 4, 2],
  ])('leaves the address open after overlapping correct passcodes, %s', async (_label, typos, overlapping) => {
    for (let i = 0; i < typos; i++) await login(WRONG)
    await Promise.all(Array.from({ length: overlapping }, () => login(RIGHT)))
    expect((await login(RIGHT)).status).toBe(200)
  })

  it('refuses the sign-in with 503 when the attempt counter fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const broken = { prepare: () => { throw new Error('d1 down') } } as unknown as D1Database
    expect((await login(RIGHT, { ADMIN_SECRET: SECRET, DB: broken })).status).toBe(503)
  })
})
