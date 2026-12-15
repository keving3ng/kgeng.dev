import { postMetaTags, postTabTitle } from '../_postMeta'
import { logger } from '../api/_shared'
import { notFound } from '../_notFound'

interface Env {
  DB?: D1Database
}

interface TitleRow {
  title: string
}

/**
 * Serves the app shell for a post link with the post's own title and Open Graph tags,
 * so shared links and search results show the post instead of the generic site.
 * An unknown or unpublished slug gets the shell with a 404 (SITE-79); any other problem falls back to the plain shell.
 */
export const onRequest: PagesFunction<Env> = async (context) => {
  const shell = await context.next()
  const { DB } = context.env
  const slug = context.params.slug
  const { method } = context.request
  if ((method !== 'GET' && method !== 'HEAD') || !DB || typeof slug !== 'string' || !shell.ok) return shell

  try {
    const row = await DB.prepare('SELECT title FROM posts WHERE slug = ? AND published = 1').bind(slug).first<TitleRow>()
    if (!row) return notFound(shell)
    const url = new URL(context.request.url)
    const canonical = `${url.origin}/post/${encodeURIComponent(slug)}`
    return new HTMLRewriter()
      .on('title', { element: (title) => title.setInnerContent(postTabTitle(row.title)) })
      .on('head', { element: (head) => head.append(postMetaTags(row.title, canonical), { html: true }) })
      .transform(shell)
  } catch (error) {
    logger.error('Failed to add post meta tags', { endpoint: 'post-meta', slug, detail: String(error) })
    return shell
  }
}
