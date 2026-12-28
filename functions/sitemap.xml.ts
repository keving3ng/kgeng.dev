import { buildSitemap, type SitemapPost } from './_sitemap'
import { logger } from './api/_shared'

interface Env {
  DB?: D1Database
}

const SITEMAP_CACHE_SECONDS = 3600
const SITE_ORIGIN = 'https://kgeng.dev'

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { DB } = context.env
  let posts: SitemapPost[] = []
  if (DB) {
    try {
      const { results } = await DB.prepare(
        'SELECT slug, date FROM posts WHERE published = 1 ORDER BY COALESCE(date, created_at) DESC',
      ).all<SitemapPost>()
      posts = results ?? []
    } catch (error) {
      logger.error('Failed to read posts for the sitemap', { endpoint: 'sitemap', detail: String(error) })
      return new Response('sitemap unavailable', { status: 503 })
    }
  }
  return new Response(buildSitemap(SITE_ORIGIN, posts), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': `public, max-age=${SITEMAP_CACHE_SECONDS}`,
    },
  })
}

export const onRequestHead = onRequestGet
