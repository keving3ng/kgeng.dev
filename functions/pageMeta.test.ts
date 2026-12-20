import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createTestD1 } from './api/_testing/sqliteD1'
import { onRequest as catchAll } from './[[path]]'
import { onRequest as postPage } from './post/[slug]'
import { STATIC_SITEMAP_PATHS } from './_sitemap'

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const KEYS = ['canonical', 'title', 'description', 'og:url', 'og:title', 'og:description', 'og:type', 'twitter:card']

async function tagsAt(path: string, fn: typeof catchAll = catchAll, env: unknown = {}, params = {}) {
  const next = async () => new Response(indexHtml, { headers: { 'Content-Type': 'text/html' } })
  const html = await (await fn({ request: new Request(`https://kgeng.dev${path}`), env, params, next } as never)).text()
  const found = [...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"|<link rel="(canonical)" href="([^"]*)"|<(title)>([^<]*)</g)]
  return Object.fromEntries(KEYS.map((key) => [key, found.filter((m) => [m[1], m[3], m[5]].includes(key)).map((m) => m[2] ?? m[4] ?? m[6])]))
}

describe('SITE-82: every page carries social and canonical meta tags', () => {
  it.each(STATIC_SITEMAP_PATHS)('%s has one lowercase set of tags with absolute urls', async (path) => {
    const found = await tagsAt(path)
    for (const key of KEYS) expect(found[key], key).toHaveLength(1)
    expect([found.canonical[0], found['og:url'][0], found['og:type'][0], found['twitter:card'][0]]).toEqual([`https://kgeng.dev${path}`, `https://kgeng.dev${path}`, 'website', 'summary'])
    for (const copy of [found.title[0], found['og:title'][0], found['og:description'][0]]) expect(copy).toBe(copy.toLowerCase())
    if (path !== '/') expect(found['og:description']).not.toEqual((await tagsAt('/'))['og:description'])
  })

  it.each([['/work/', '/work'], ['/trips/japan', '/trips/japan']])('%s is canonical at %s, not the home page', async (path, canonical) => {
    expect((await tagsAt(path)).canonical).toEqual([`https://kgeng.dev${canonical}`])
  })

  it('post pages keep their own escaped title as an article', async () => {
    const { db } = await createTestD1()
    await db.prepare(`INSERT INTO posts (id, title, slug) VALUES ('1', 'Tea "&" <b>', 'tea')`).run()
    const found = await tagsAt('/post/tea', postPage as typeof catchAll, { DB: db }, { slug: 'tea' })
    expect([found.title, found['og:title'], found['og:type'], found.canonical].flat()).toEqual(['tea &quot;&amp;&quot; &lt;b&gt; · kevin geng', 'tea &quot;&amp;&quot; &lt;b&gt; · kevin geng', 'article', 'https://kgeng.dev/post/tea'])
  })
})
