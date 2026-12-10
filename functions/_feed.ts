import { escapeXml } from './_xml'

export interface FeedPost {
  title: string
  slug: string
  date: string | null
}

const FEED_TITLE = 'kevin geng'
const FEED_DESCRIPTION = 'writing by kevin geng'

function pubDate(date: string | null): string {
  if (!date) return ''
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  return `<pubDate>${parsed.toUTCString()}</pubDate>`
}

function item(origin: string, { title, slug, date }: FeedPost): string {
  const link = escapeXml(`${origin}/post/${encodeURIComponent(slug)}`)
  return `<item><title>${escapeXml(title.trim().toLowerCase())}</title><link>${link}</link><guid isPermaLink="true">${link}</guid>${pubDate(date)}</item>`
}

/** The /feed.xml body (RSS 2.0). Posts are expected newest first. */
export function buildFeed(origin: string, posts: FeedPost[]): string {
  const items = posts.map((post) => item(origin, post)).join('')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${FEED_TITLE}</title><link>${origin}/writing</link><description>${FEED_DESCRIPTION}</description>${items}</channel></rss>\n`
}
