import { buildFeed, type FeedPost } from './_feed'
import { logger } from './api/_shared'

interface Env {
  DB?: D1Database
}

const FEED_CACHE_SECONDS = 3600
const SITE_ORIGIN = 'https://kgeng.dev'

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { DB } = context.env
  let posts: FeedPost[] = []
  if (DB) {
    try {
      // Same posts the writing page lists: bullpen-sourced posts have their own page.
      const { results } = await DB.prepare(
        "SELECT title, slug, date FROM posts WHERE published = 1 AND source != 'bullpen' ORDER BY COALESCE(date, created_at) DESC, created_at DESC",
      ).all<FeedPost>()
      posts = results ?? []
    } catch (error) {
      logger.error('Failed to read posts for the feed', { endpoint: 'feed', detail: String(error) })
      return new Response('feed unavailable', { status: 503 })
    }
  }
  return new Response(buildFeed(SITE_ORIGIN, posts), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': `public, max-age=${FEED_CACHE_SECONDS}`,
    },
  })
}

/** HEAD gets the same answer; without it HEAD falls through to the catch-all 404 (SITE-79). */
export const onRequestHead = onRequestGet
