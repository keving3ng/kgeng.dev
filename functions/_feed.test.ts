import { describe, expect, it } from 'vitest'
import { buildFeed } from './_feed'

describe('buildFeed', () => {
  it('lists posts in the given order with escaped lowercase titles, permalinks and dates', () => {
    const xml = buildFeed('https://kgeng.dev', [
      { title: ' Tea & Toast ', slug: 'tea toast', date: '2026-12-01' },
      { title: 'undated', slug: 'undated', date: null },
    ])
    expect(xml).toContain('<title>tea &amp; toast</title><link>https://kgeng.dev/post/tea%20toast</link>')
    expect(xml).toContain('<pubDate>Tue, 01 Dec 2026 00:00:00 GMT</pubDate>')
    expect(xml.indexOf('tea &amp; toast')).toBeLessThan(xml.indexOf('undated'))
    expect(xml).not.toMatch(/undated<\/guid><pubDate>/)
  })
})
