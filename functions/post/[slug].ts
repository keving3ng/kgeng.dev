import { paths } from '../../src/config/paths'
import { SITE_DESCRIPTION, rewriteShell } from '../_pageMeta'
import { logger } from '../api/_shared'
import { notFound } from '../_notFound'

interface Env {
  DB?: D1Database
}

interface TitleRow {
  title: string
}

const RETIRED_SLUGS: ReadonlySet<string> = new Set([
  'the-night-every-run-failed-in-five-seconds',
  'notes-that-say-stop-dont-stop-anything',
])

export const onRequest: PagesFunction<Env> = async (context) => {
  const retired = context.params.slug
  if (typeof retired === 'string' && RETIRED_SLUGS.has(retired)) {
    return Response.redirect(new URL(paths.bullpen, context.request.url).toString(), 302)
  }
  const shell = await context.next()
  const { DB } = context.env
  const slug = context.params.slug
  const { method } = context.request
  if ((method !== 'GET' && method !== 'HEAD') || !DB || typeof slug !== 'string' || !shell.ok) return shell

  try {
    const row = await DB.prepare('SELECT title FROM posts WHERE slug = ? AND published = 1').bind(slug).first<TitleRow>()
    if (!row) return notFound(shell)
    if (method === 'HEAD') return shell
    return await rewriteShell(shell, { title: row.title, description: SITE_DESCRIPTION, type: 'article' }, `/post/${encodeURIComponent(slug)}`)
  } catch (error) {
    logger.error('Failed to add post meta tags', { endpoint: 'post-meta', slug, detail: String(error) })
    return shell
  }
}
