import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeCaches } from '../_testing/fakeCaches'
import { onRequestPost } from './auth'
import type { TripsEnv } from './_helpers'

const SECRET = 'correct-horse'

function login(authorization: string | null, env: TripsEnv = { ADMIN_SECRET: SECRET }, ip = '198.51.100.1'): Promise<Response> {
  const headers: Record<string, string> = { 'CF-Connecting-IP': ip }
  if (authorization !== null) headers.Authorization = authorization
  const request = new Request('https://kgeng.dev/api/trips/auth', { method: 'POST', headers })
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

  it('returns 429 once one address passes the rate limit, before checking the token', async () => {
    for (let i = 0; i < 60; i++) expect((await login(null, undefined, '198.51.100.9')).status).toBe(401)
    expect((await login(`Bearer ${SECRET}`, undefined, '198.51.100.9')).status).toBe(429)
    expect((await login(`Bearer ${SECRET}`, undefined, '198.51.100.10')).status).toBe(200)
  })
})
