import { isKnownRoute } from '../src/config/routePatterns'
import { notFound } from './_notFound'

export const onRequest: PagesFunction = async (context) => {
  const response = await context.next()
  const { method } = context.request
  if (method !== 'GET' && method !== 'HEAD') return response
  if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) return response
  if (isKnownRoute(new URL(context.request.url).pathname)) return response
  return notFound(response)
}
