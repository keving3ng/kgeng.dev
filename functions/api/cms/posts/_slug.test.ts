import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestD1, type TestD1 } from '../../_testing/sqliteD1'
import { onRequestPut } from './[slug]'
import { onRequestGet as getPostBySlug } from '../../posts/[slug]'
import { onRequestGet as listPosts } from '../../posts'
import { upsertNotionPosts } from '../../posts/_store'
import { onRequestPost as adminLogin } from '../../trips/auth'

const SECRET = 'test-bullpen-publish-secret'
const ADMIN_SECRET = 'test-kevin-admin-secret'

/** In-memory stand-in for the Workers Cache API used by checkRateLimit. */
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

function call(handler: Handler, request: Request, env: object, params: Record<string, string>): Promise<Response> {
  return handler({ request, env, params } as never)
}

function putRequest(slug: string, body: unknown, token = SECRET): Request {
  return new Request(`https://kgeng.dev/api/cms/posts/${slug}`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const validBody = { title: 'Week 1 at Bullpen', markdown: '# hello\n\nfrom leon', source: 'bullpen', published: true }

describe('PUT /api/cms/posts/[slug]', () => {
  let t: TestD1
  let env: { DB: D1Database; ADMIN_SECRET: string; BULLPEN_PUBLISH_SECRET?: string }

  beforeEach(async () => {
    installFakeCaches()
    t = await createTestD1()
    env = { DB: t.db, ADMIN_SECRET, BULLPEN_PUBLISH_SECRET: SECRET }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('rejects a missing or wrong publish secret', async () => {
    const res = await call(onRequestPut as Handler, putRequest('leon-week-1', validBody, 'nope'), env, { slug: 'leon-week-1' })
    expect(res.status).toBe(401)
  })

  it("rejects Kevin's admin secret: only the bullpen publish secret may publish", async () => {
    const res = await call(onRequestPut as Handler, putRequest('leon-week-1', validBody, ADMIN_SECRET), env, { slug: 'leon-week-1' })
    expect(res.status).toBe(401)
  })

  it('the bullpen publish secret cannot log in to the admin UI', async () => {
    const login = new Request('https://kgeng.dev/api/trips/auth', {
      method: 'POST',
      headers: { authorization: `Bearer ${SECRET}` },
    })
    const res = await call(adminLogin as Handler, login, env, {})
    expect(res.status).toBe(401)
  })

  it('returns 503 while the publish secret is not configured', async () => {
    const res = await call(onRequestPut as Handler, putRequest('leon-week-1', validBody), { DB: t.db, ADMIN_SECRET }, { slug: 'leon-week-1' })
    expect(res.status).toBe(503)
  })

  it('returns 503 when the publish secret is set to the admin secret (scoping would be lost)', async () => {
    const shared = { DB: t.db, ADMIN_SECRET, BULLPEN_PUBLISH_SECRET: ADMIN_SECRET }
    const res = await call(onRequestPut as Handler, putRequest('leon-week-1', validBody, ADMIN_SECRET), shared, { slug: 'leon-week-1' })
    expect(res.status).toBe(503)
  })

  it("does not share a rate-limit bucket with Kevin's admin login", async () => {
    const login = (): Request => new Request('https://kgeng.dev/api/trips/auth', {
      method: 'POST',
      headers: { authorization: 'Bearer wrong', 'CF-Connecting-IP': '203.0.113.7' },
    })
    let lastLogin = 0
    for (let i = 0; i < 61; i++) lastLogin = (await call(adminLogin as Handler, login(), env, {})).status
    expect(lastLogin).toBe(429)

    const publish = putRequest('leon-week-1', validBody)
    publish.headers.set('CF-Connecting-IP', '203.0.113.7')
    const res = await call(onRequestPut as Handler, publish, env, { slug: 'leon-week-1' })
    expect(res.status).toBe(201)
  })

  it('creates (201) then updates (200) a bullpen post, and GET /api/posts/<slug> returns it', async () => {
    const created = await call(onRequestPut as Handler, putRequest('leon-week-1', validBody), env, { slug: 'leon-week-1' })
    expect(created.status).toBe(201)
    expect(await created.json()).toMatchObject({ slug: 'leon-week-1', source: 'bullpen', published: true })

    const updated = await call(onRequestPut as Handler, putRequest('leon-week-1', { ...validBody, title: 'Edited' }), env, { slug: 'leon-week-1' })
    expect(updated.status).toBe(200)

    const get = await call(getPostBySlug as Handler, new Request('https://kgeng.dev/api/posts/leon-week-1'), env, { slug: 'leon-week-1' })
    expect(get.status).toBe(200)
    expect(await get.json()).toMatchObject({
      slug: 'leon-week-1', title: 'Edited', source: 'bullpen', markdown: '# hello\n\nfrom leon', blocks: [],
    })

    const list = await call(listPosts as Handler, new Request('https://kgeng.dev/api/posts'), env, {})
    expect(await list.json()).toEqual([expect.objectContaining({ slug: 'leon-week-1', source: 'bullpen' })])
  })

  it('unpublishing hides the post from GET (404)', async () => {
    await call(onRequestPut as Handler, putRequest('leon-week-1', validBody), env, { slug: 'leon-week-1' })
    const res = await call(onRequestPut as Handler, putRequest('leon-week-1', { ...validBody, published: false }), env, { slug: 'leon-week-1' })
    expect(res.status).toBe(200)

    const get = await call(getPostBySlug as Handler, new Request('https://kgeng.dev/api/posts/leon-week-1'), env, { slug: 'leon-week-1' })
    expect(get.status).toBe(404)
  })

  it('returns 409 and leaves a notion post with the same slug untouched', async () => {
    await upsertNotionPosts(t.db, [{
      id: 'n1', notionPageId: 'n1', title: 'Kevin', slug: 'kevin-post', tags: [], date: null, published: true, blocks: [],
    }])
    const res = await call(onRequestPut as Handler, putRequest('kevin-post', validBody), env, { slug: 'kevin-post' })
    expect(res.status).toBe(409)
    const row = await t.db.prepare('SELECT title, source FROM posts WHERE slug = ?').bind('kevin-post').first()
    expect(row).toEqual({ title: 'Kevin', source: 'notion' })
  })

  it.each([
    ['invalid json', '{nope'],
    ['missing title', { ...validBody, title: '' }],
    ['non-string markdown', { ...validBody, markdown: 42 }],
    ['wrong source', { ...validBody, source: 'notion' }],
    ['non-boolean published', { ...validBody, published: 'yes' }],
    ['oversized markdown', { ...validBody, markdown: 'x'.repeat(200_001) }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await call(onRequestPut as Handler, putRequest('leon-week-1', body), env, { slug: 'leon-week-1' })
    expect(res.status).toBe(400)
  })

  it.each(['ab', 'sync', 'Upper-Case', 'has_underscore', 'a'.repeat(81)])('rejects invalid slug %s with 400', async (slug) => {
    const res = await call(onRequestPut as Handler, putRequest(slug, validBody), env, { slug })
    expect(res.status).toBe(400)
  })
})
