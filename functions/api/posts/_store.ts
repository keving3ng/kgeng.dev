export type PostSource = 'notion' | 'bullpen'

export const NOTION_SOURCE: PostSource = 'notion'
export const BULLPEN_SOURCE: PostSource = 'bullpen'

export interface NotionPostInput {
  id: string
  notionPageId: string
  title: string
  slug: string
  tags: string[]
  date: string | null
  published: boolean
  blocks: unknown[]
}

export interface SlugClash {
  slug: string
  pages: { notionPageId: string | null; title: string }[]
}

export interface NotionSyncResult {
  synced: number
  created: number
  updated: number
  skipped: string[]
  clashes: SlugClash[]
}

interface StoredPost {
  id: string
  notion_page_id: string | null
  title: string
  slug: string
  source: PostSource
}

export interface BullpenPostInput {
  slug: string
  title: string
  markdown: string
  published: boolean
  today: string
}

export type BullpenUpsertResult =
  | { kind: 'created'; id: string }
  | { kind: 'updated'; id: string }
  | { kind: 'conflict' }

async function getStoredPosts(db: D1Database): Promise<StoredPost[]> {
  const { results } = await db
    .prepare('SELECT id, notion_page_id, title, slug, source FROM posts')
    .all<StoredPost>()
  return results
}

function findSlugClashes(posts: NotionPostInput[], stored: StoredPost[]): SlugClash[] {
  const incomingPageIds = new Set(posts.map((post) => post.notionPageId))
  const keptRows = stored.filter((row) => !row.notion_page_id || !incomingPageIds.has(row.notion_page_id))
  const claims = [
    ...posts.map((post) => ({ slug: post.slug, notionPageId: post.notionPageId, title: post.title })),
    ...keptRows.map((row) => ({ slug: row.slug, notionPageId: row.notion_page_id, title: row.title })),
  ]

  const pagesBySlug = new Map<string, Map<string | null, SlugClash['pages'][number]>>()
  for (const { slug, notionPageId, title } of claims) {
    const pages = pagesBySlug.get(slug) ?? new Map<string | null, SlugClash['pages'][number]>()
    pages.set(notionPageId, { notionPageId, title })
    pagesBySlug.set(slug, pages)
  }

  return [...pagesBySlug]
    .filter(([, pages]) => pages.size > 1)
    .map(([slug, pages]) => ({ slug, pages: [...pages.values()] }))
}

function separateClashes(
  posts: NotionPostInput[],
  stored: StoredPost[],
): { writable: NotionPostInput[]; clashes: SlugClash[] } {
  const clashes: SlugClash[] = []
  let writable = posts
  let found = findSlugClashes(writable, stored)
  while (found.length > 0) {
    clashes.push(...found)
    const clashingSlugs = new Set(found.map((clash) => clash.slug))
    writable = writable.filter((post) => !clashingSlugs.has(post.slug))
    found = findSlugClashes(writable, stored)
  }
  return { writable, clashes }
}

function buildSlugRelease(db: D1Database, notionPageIds: string[]): D1PreparedStatement {
  return db
    .prepare(`
      UPDATE posts SET slug = 'moving:' || id
      WHERE notion_page_id IN (SELECT value FROM json_each(?))
    `)
    .bind(JSON.stringify(notionPageIds))
}

function buildNotionUpsert(db: D1Database, post: NotionPostInput): D1PreparedStatement {
  return db
    .prepare(`
      INSERT INTO posts (id, notion_page_id, title, slug, tags, date, published, blocks, source, synced_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'notion', datetime('now'), datetime('now'))
      ON CONFLICT(notion_page_id) DO UPDATE SET
        title = excluded.title,
        slug = excluded.slug,
        tags = excluded.tags,
        date = excluded.date,
        published = excluded.published,
        blocks = excluded.blocks,
        synced_at = datetime('now'),
        updated_at = datetime('now')
      WHERE posts.source = 'notion'
    `)
    .bind(
      post.id,
      post.notionPageId,
      post.title,
      post.slug,
      JSON.stringify(post.tags),
      post.date,
      post.published ? 1 : 0,
      JSON.stringify(post.blocks),
    )
}

export async function upsertNotionPosts(
  db: D1Database,
  posts: NotionPostInput[],
): Promise<NotionSyncResult> {
  const stored = await getStoredPosts(db)
  const bullpenSlugs = new Set(stored.filter((row) => row.source === BULLPEN_SOURCE).map((row) => row.slug))
  const storedSlugs = new Map(stored.map((row) => [row.notion_page_id, row.slug]))

  const skipped = posts.filter((post) => bullpenSlugs.has(post.slug)).map((post) => post.slug)
  const { writable, clashes } = separateClashes(posts.filter((post) => !bullpenSlugs.has(post.slug)), stored)
  const known = writable.filter((post) => storedSlugs.has(post.notionPageId))
  const moving = known.filter((post) => storedSlugs.get(post.notionPageId) !== post.slug)

  if (writable.length > 0) {
    await db.batch([
      buildSlugRelease(db, moving.map((post) => post.notionPageId)),
      ...writable.map((post) => buildNotionUpsert(db, post)),
    ])
  }

  return {
    synced: writable.length,
    created: writable.length - known.length,
    updated: known.length,
    skipped,
    clashes,
  }
}

export async function getPublishedNotionPageIds(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare('SELECT notion_page_id FROM posts WHERE source = ? AND published = 1 AND notion_page_id IS NOT NULL')
    .bind(NOTION_SOURCE)
    .all<{ notion_page_id: string }>()
  return results.map((r) => r.notion_page_id)
}

export async function unpublishNotionPosts(db: D1Database, notionPageIds: string[]): Promise<void> {
  await db
    .prepare(`
      UPDATE posts SET published = 0, updated_at = datetime('now')
      WHERE source = ? AND notion_page_id IN (SELECT value FROM json_each(?))
    `)
    .bind(NOTION_SOURCE, JSON.stringify(notionPageIds))
    .run()
}

function bullpenPostId(slug: string): string {
  return `bullpen:${slug}`
}

export async function upsertBullpenPost(
  db: D1Database,
  input: BullpenPostInput,
): Promise<BullpenUpsertResult> {
  const existing = await db
    .prepare('SELECT id, source FROM posts WHERE slug = ?')
    .bind(input.slug)
    .first<{ id: string; source: PostSource }>()

  if (existing && existing.source !== BULLPEN_SOURCE) {
    return { kind: 'conflict' }
  }

  const id = existing?.id ?? bullpenPostId(input.slug)
  const result = await db
    .prepare(`
      INSERT INTO posts (id, notion_page_id, title, slug, tags, date, published, blocks, markdown, source, synced_at, updated_at)
      VALUES (?, NULL, ?, ?, '[]', ?, ?, '[]', ?, 'bullpen', datetime('now'), datetime('now'))
      ON CONFLICT(slug) DO UPDATE SET
        title = excluded.title,
        published = excluded.published,
        markdown = excluded.markdown,
        updated_at = datetime('now')
      WHERE posts.source = 'bullpen'
    `)
    .bind(id, input.title, input.slug, input.today, input.published ? 1 : 0, input.markdown)
    .run()

  if (result.meta.changes === 0) {
    return { kind: 'conflict' }
  }

  return existing ? { kind: 'updated', id } : { kind: 'created', id }
}
