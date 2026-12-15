import { isKnownRoute } from '../src/config/routePatterns'
import { notFound } from './_notFound'

/**
 * Runs for any path no other Function claims. Static files pass through untouched; for everything
 * else Pages serves the SPA shell with a 200, so a path that matches no client route
 * (`src/config/routePatterns.ts`) gets that shell with a 404 instead (SITE-79). No top-level 404.html:
 * on Pages that would turn off the SPA fallback and break real deep links.
 */
export const onRequest: PagesFunction = async (context) => {
  const response = await context.next()
  const { method } = context.request
  if (method !== 'GET' && method !== 'HEAD') return response
  if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) return response
  if (isKnownRoute(new URL(context.request.url).pathname)) return response
  return notFound(response)
}
