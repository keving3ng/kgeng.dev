import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestD1 } from './api/_testing/sqliteD1'
import { onRequest as catchAll } from './[[path]]'
import { onRequest as postPage } from './post/[slug]'
import * as feed from './feed.xml'
import * as sitemap from './sitemap.xml'

const shell = () => new Response('<html><head><title>x</title></head></html>', { headers: { 'Content-Type': 'text/html' } })

function context(path: string, env: unknown = {}, params: Record<string, string> = {}, next = shell) {
  return { request: new Request(`https://kgeng.dev${path}`), env, params, next: async () => next() } as never
}

afterEach(() => vi.unstubAllGlobals())

describe('SITE-79: unknown pages and posts return 404 with the app shell', () => {
  it.each([
    ['/nope', 404],
    ['/trips/some-trip', 200],
    ['/picks/recipes/abc', 200],
  ])('catch-all answers %s with %i', async (path, status) => {
    const res = await catchAll(context(path))
    expect(res.status).toBe(status)
    expect(await res.text()).toContain('<html>')
  })

  it('leaves static files alone', async () => {
    const asset = () => new Response('x', { headers: { 'Content-Type': 'image/png' } })
    expect((await catchAll(context('/nope.png', {}, {}, asset))).status).toBe(200)
  })

  it.each([['sitemap', sitemap], ['feed', feed]] as const)('%s answers HEAD itself instead of falling through to the 404', async (_, fn) => {
    const res = await (fn as { onRequestHead?: typeof catchAll }).onRequestHead?.(context('/x'))
    expect(res?.status).toBe(200)
  })

  it.each([
    ['real-post', 200],
    ['nope', 404],
  ])('post page /post/%s answers %i', async (slug, status) => {
    vi.stubGlobal('HTMLRewriter', class { on() { return this } transform(r: Response) { return r } })
    const { db } = await createTestD1()
    await db.prepare("INSERT INTO posts (id, title, slug) VALUES ('1', 'Real', 'real-post')").run()
    const res = await postPage(context(`/post/${slug}`, { DB: db }, { slug }))
    expect(res.status).toBe(status)
  })
})
