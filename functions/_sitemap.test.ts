import { describe, expect, it } from 'vitest'
import { buildSitemap } from './_sitemap'

describe('buildSitemap', () => {
  const xml = buildSitemap('https://kgeng.dev', [
    { slug: 'hello world', date: '2026-12-01' },
    { slug: 'a&b', date: null },
  ])

  it('lists the fixed public pages and never the cms', () => {
    expect(xml).toContain('<loc>https://kgeng.dev/about</loc>')
    expect(xml).not.toContain('/cms')
  })

  it('lists each published post with an escaped permalink and its date when it has one', () => {
    expect(xml).toContain('<loc>https://kgeng.dev/post/hello%20world</loc><lastmod>2026-12-01</lastmod>')
    expect(xml).toContain('<loc>https://kgeng.dev/post/a%26b</loc></url>')
  })
})
