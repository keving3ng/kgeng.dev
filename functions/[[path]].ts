import { isKnownRoute } from '../src/config/routePatterns'
import { notFound } from './_notFound'
import { metaForPath, rewriteShell } from './_pageMeta'

export const onRequest: PagesFunction = async (context) => {
  const response = await context.next()
  const { method } = context.request
  if (method !== 'GET' && method !== 'HEAD') return response
  if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) return response
  const { pathname } = new URL(context.request.url)
  if (!isKnownRoute(pathname)) return notFound(response)
  if (method === 'HEAD') return response
  return rewriteShell(response, metaForPath(pathname), pathname)
}
