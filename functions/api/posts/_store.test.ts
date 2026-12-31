import { beforeEach, describe, expect, it } from 'vitest'
import { createTestD1, type TestD1 } from '../_testing/sqliteD1'
import { upsertBullpenPost, upsertNotionPosts, type NotionPostInput } from './_store'

function notionPost(overrides: Partial<NotionPostInput> = {}): NotionPostInput {
  return {
    id: 'notion-page-1',
    notionPageId: 'notion-page-1',
    title: 'Kevin post',
    slug: 'kevin-post',
    tags: ['dev'],
    date: '2026-01-01',
    published: true,
    blocks: [{ id: 'b1', type: 'paragraph' }],
    ...overrides,
  }
}

interface Row {
  id: string
  title: string
  slug: string
  source: string
  markdown: string | null
  published: number
  blocks: string
  date: string | null
}

async function rowBySlug(t: TestD1, slug: string): Promise<Row | null> {
  return t.db.prepare('SELECT * FROM posts WHERE slug = ?').bind(slug).first<Row>()
}

describe('posts store', () => {
  let t: TestD1

  beforeEach(async () => {
    t = await createTestD1()
  })

  it('creates then updates a bullpen post by slug', async () => {
    const created = await upsertBullpenPost(t.db, {
      slug: 'leon-week-1', title: 'Week 1', markdown: '# hi', published: true, today: '2026-12-02',
    })
    expect(created.kind).toBe('created')

    const updated = await upsertBullpenPost(t.db, {
      slug: 'leon-week-1', title: 'Week 1 (edited)', markdown: '# hello', published: false, today: '2026-12-09',
    })
    expect(updated.kind).toBe('updated')

    const row = await rowBySlug(t, 'leon-week-1')
    expect(row).toMatchObject({
      source: 'bullpen',
      title: 'Week 1 (edited)',
      markdown: '# hello',
      published: 0,
      blocks: '[]',
      date: '2026-12-02',
    })
    expect(created.kind === 'created' && updated.kind === 'updated' && created.id === updated.id).toBe(true)
  })

  it('notion sync never overwrites a bullpen post that shares its slug, and does not throw', async () => {
    await upsertBullpenPost(t.db, {
      slug: 'shared-slug', title: 'Leon post', markdown: 'leon body', published: true, today: '2026-12-02',
    })

    const result = await upsertNotionPosts(t.db, [
      notionPost({ id: 'n-shared', notionPageId: 'n-shared', slug: 'shared-slug', title: 'Notion post' }),
      notionPost(),
    ])

    expect(result.skipped).toEqual(['shared-slug'])
    expect(result.created).toBe(1)
    expect(await rowBySlug(t, 'shared-slug')).toMatchObject({
      source: 'bullpen', title: 'Leon post', markdown: 'leon body', published: 1,
    })
    expect(await rowBySlug(t, 'kevin-post')).toMatchObject({ source: 'notion' })
  })

  it('notion sync renaming a page onto a bullpen slug leaves both rows intact', async () => {
    await upsertNotionPosts(t.db, [notionPost()])
    await upsertBullpenPost(t.db, {
      slug: 'leon-post', title: 'Leon post', markdown: 'leon body', published: true, today: '2026-12-02',
    })

    const result = await upsertNotionPosts(t.db, [notionPost({ slug: 'leon-post', title: 'Renamed' })])

    expect(result.skipped).toEqual(['leon-post'])
    expect(await rowBySlug(t, 'leon-post')).toMatchObject({ source: 'bullpen', title: 'Leon post' })
    expect(await rowBySlug(t, 'kevin-post')).toMatchObject({ source: 'notion', title: 'Kevin post' })
  })

  it('notion sync leaves bullpen posts with other slugs untouched', async () => {
    await upsertBullpenPost(t.db, {
      slug: 'leon-only', title: 'Leon only', markdown: 'body', published: true, today: '2026-12-02',
    })
    const before = await rowBySlug(t, 'leon-only')

    await upsertNotionPosts(t.db, [notionPost()])
    await upsertNotionPosts(t.db, [notionPost({ title: 'Kevin post v2' })])

    expect(await rowBySlug(t, 'leon-only')).toEqual(before)
    const { results } = await t.db.prepare('SELECT COUNT(*) AS n FROM posts').all<{ n: number }>()
    expect(results[0]?.n).toBe(2)
  })

  it('notion sync still creates then updates notion posts', async () => {
    const first = await upsertNotionPosts(t.db, [notionPost()])
    expect(first).toEqual({ synced: 1, created: 1, updated: 0, skipped: [], clashes: [] })

    const second = await upsertNotionPosts(t.db, [notionPost({ title: 'Kevin post v2' })])
    expect(second).toEqual({ synced: 1, created: 0, updated: 1, skipped: [], clashes: [] })
    expect((await rowBySlug(t, 'kevin-post'))?.title).toBe('Kevin post v2')
  })

  describe('pages that share a slug (SITE-107)', () => {
    const page = (id: string, slug: string) => notionPost({ id, notionPageId: id, slug, title: id })
    const slugs = async () => {
      const { results } = await t.db.prepare('SELECT id, slug FROM posts ORDER BY id').all<{ id: string; slug: string }>()
      return Object.fromEntries(results.map((row) => [row.id, row.slug]))
    }
    const named = (id: string) => ({ notionPageId: id, title: id })

    it.each([
      ['a stored post missing from this sync', [page('old', 'a')], [page('new', 'a'), page('c', 'c')],
        [{ slug: 'a', pages: [named('new'), named('old')] }], { old: 'a', c: 'c' }],
      ['a stored post whose own move was skipped', [page('p', 'a'), page('q', 'b')], [page('p', 'b'), page('q', 'b'), page('r', 'a'), page('c', 'c')],
        [{ slug: 'b', pages: [named('p'), named('q')] }, { slug: 'a', pages: [named('r'), named('p')] }], { p: 'a', q: 'b', c: 'c' }],
      ['nothing, when two pages swap slugs', [page('p', 'a'), page('q', 'b')], [page('p', 'b'), page('q', 'a')], [], { p: 'b', q: 'a' }],
      ['nothing, when one page is listed twice', [], [page('p', 'a'), page('p', 'a')], [], { p: 'a' }],
    ])('names a clash with %s', async (_what, before, incoming, clashes, after) => {
      await upsertNotionPosts(t.db, before)
      expect((await upsertNotionPosts(t.db, incoming)).clashes).toEqual(clashes)
      expect(await slugs()).toEqual(after)
    })
  })
})
