/**
 * D1 writes for the `posts` table. Two sources share it:
 * - `notion`: Kevin's posts, written only by Notion sync (POST /api/cms/posts/sync).
 * - `bullpen`: Leon's posts, written only by PUT /api/cms/posts/<slug>.
 * Neither writer may overwrite or delete the other source's rows.
 */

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

export interface NotionSyncResult {
  synced: number
  created: number
  updated: number
  /** Notion slugs not written because a bullpen post already owns that slug. */
  skipped: string[]
}

export interface BullpenPostInput {
  slug: string
  title: string
  markdown: string
  published: boolean
  /** YYYY-MM-DD; becomes the post date on first insert only. */
  today: string
}

export type BullpenUpsertResult =
  | { kind: 'created'; id: string }
  | { kind: 'updated'; id: string }
  | { kind: 'conflict' }

async function getBullpenSlugs(db: D1Database): Promise<Set<string>> {
  const { results } = await db
    .prepare('SELECT slug FROM posts WHERE source = ?')
    .bind(BULLPEN_SOURCE)
    .all<{ slug: string }>()
  return new Set((results ?? []).map((r) => r.slug))
}

async function getExistingNotionPageIds(db: D1Database): Promise<Set<string>> {
  const { results } = await db
    .prepare('SELECT notion_page_id FROM posts WHERE notion_page_id IS NOT NULL')
    .all<{ notion_page_id: string }>()
  return new Set((results ?? []).map((r) => r.notion_page_id))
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

/**
 * Upserts Notion posts. A Notion post whose slug is owned by a bullpen post is skipped (and
 * reported), so the slug UNIQUE constraint never fails the batch and bullpen rows stay untouched.
 */
export async function upsertNotionPosts(
  db: D1Database,
  posts: NotionPostInput[],
): Promise<NotionSyncResult> {
  const bullpenSlugs = await getBullpenSlugs(db)
  const existingPageIds = await getExistingNotionPageIds(db)

  const writable = posts.filter((post) => !bullpenSlugs.has(post.slug))
  const skipped = posts.filter((post) => bullpenSlugs.has(post.slug)).map((post) => post.slug)
  const updated = writable.filter((post) => existingPageIds.has(post.notionPageId)).length

  if (writable.length > 0) {
    await db.batch(writable.map((post) => buildNotionUpsert(db, post)))
  }

  return {
    synced: writable.length,
    created: writable.length - updated,
    updated,
    skipped,
  }
}

function bullpenPostId(slug: string): string {
  return `bullpen:${slug}`
}

/**
 * Creates or updates a bullpen post by slug. Returns `conflict` when the slug belongs to a Notion
 * post; that row is never modified.
 */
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

  // Zero changes means a Notion post took the slug between the read and the write.
  if (result.meta.changes === 0) {
    return { kind: 'conflict' }
  }

  return existing ? { kind: 'updated', id } : { kind: 'created', id }
}
