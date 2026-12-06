import { errorResponse, guardPublicRead, jsonResponse, logger, parseStringArray, publicCacheControl } from '../_shared'

interface Env {
  DB?: D1Database
}

interface PostDetailRow {
  id: string
  title: string
  slug: string
  tags: string
  date: string | null
  blocks: string
  source: string
  markdown: string | null
}

function parseBlocks(raw: string): unknown[] {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { DB } = context.env
  const slug = context.params.slug as string
  const { corsHeaders, isLocalDev, error } = await guardPublicRead(context.request, 'posts-slug')
  if (error) return error
  if (!DB) {
    return errorResponse(503, 'posts database not configured', corsHeaders)
  }

  try {
    const row = await DB.prepare(
      'SELECT id, title, slug, tags, date, blocks, source, markdown FROM posts WHERE slug = ? AND published = 1',
    )
      .bind(slug)
      .first<PostDetailRow>()

    if (!row) {
      return errorResponse(404, 'Post not found', corsHeaders)
    }

    const post = { ...row, tags: parseStringArray(row.tags), blocks: parseBlocks(row.blocks) }

    return jsonResponse(post, 200, { ...corsHeaders, 'Cache-Control': publicCacheControl(isLocalDev, 60) })
  } catch (error) {
    logger.error('Failed to fetch post from CMS', { endpoint: 'posts/slug', slug, detail: String(error) })
    return errorResponse(500, 'Failed to fetch post', corsHeaders)
  }
}
