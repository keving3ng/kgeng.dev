import { errorResponse, guardPublicRead, jsonResponse, logger, parseStringArray, publicCacheControl } from './_shared'

interface Env {
  DB?: D1Database
}

interface PostRow {
  id: string
  title: string
  slug: string
  tags: string
  date: string | null
  source: string
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { DB } = context.env
  const { corsHeaders, isLocalDev, error } = await guardPublicRead(context.request, 'posts')
  if (error) return error
  if (!DB) {
    return errorResponse(503, 'posts database not configured', corsHeaders)
  }

  try {
    const { results } = await DB.prepare(
      'SELECT id, title, slug, tags, date, source FROM posts WHERE published = 1 ORDER BY COALESCE(date, created_at) DESC, created_at DESC',
    ).all<PostRow>()

    const posts = (results ?? []).map((row) => ({ ...row, tags: parseStringArray(row.tags) }))

    return jsonResponse(posts, 200, { ...corsHeaders, 'Cache-Control': publicCacheControl(isLocalDev, 60) })
  } catch (error) {
    logger.error('Failed to fetch posts from CMS', { endpoint: 'posts', detail: String(error) })
    return errorResponse(500, 'Failed to fetch posts', corsHeaders)
  }
}
