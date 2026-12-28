import { API_CONFIG } from './config'
import { NotionBlock } from './types/notion'

type LogLevel = 'info' | 'warn' | 'error'

interface LogContext {
  endpoint?: string
  status?: number
  blockId?: string
  [key: string]: unknown
}

function formatLog(level: LogLevel, message: string, context?: LogContext): string {
  return JSON.stringify({
    level,
    message,
    timestamp: new Date().toISOString(),
    ...context,
  })
}

export const logger = {
  info: (message: string, context?: LogContext): void => {
    console.log(formatLog('info', message, context))
  },
  warn: (message: string, context?: LogContext): void => {
    console.warn(formatLog('warn', message, context))
  },
  error: (message: string, context?: LogContext): void => {
    console.error(formatLog('error', message, context))
  },
}

const ALLOWED_ORIGINS = [
  'https://kgeng.dev',
  'https://www.kgeng.dev',
  'http://localhost:8788',
  'http://127.0.0.1:8788',
]

export function isLocalDevelopment(url: URL): boolean {
  return url.hostname === 'localhost' || url.hostname === '127.0.0.1'
}

export function getCorsHeaders(requestOrigin: string | null): Record<string, string> {
  const origin = requestOrigin && ALLOWED_ORIGINS.includes(requestOrigin)
    ? requestOrigin
    : ALLOWED_ORIGINS[0]

  return {
    'Access-Control-Allow-Origin': origin,
    'Vary': 'Origin',
  }
}

const ALLOWED_IMAGE_DOMAINS = [
  'prod-files-secure.s3.us-west-2.amazonaws.com',
  's3.us-west-2.amazonaws.com',
  'secure.notion-static.com',
  'images.unsplash.com',
]

export function isAllowedImageUrl(imageUrl: string): boolean {
  try {
    const url = new URL(imageUrl)
    return ALLOWED_IMAGE_DOMAINS.some(domain =>
      url.hostname === domain || url.hostname.endsWith('.' + domain)
    )
  } catch {
    return false
  }
}

export function jsonResponse(
  data: unknown,
  status: number,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  })
}

export function errorResponse(
  status: number,
  publicMessage: string,
  headers: Record<string, string> = {}
): Response {
  return jsonResponse({ error: publicMessage }, status, headers)
}

export function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

interface RateLimitWindow {
  count: number
  windowStart: number
}

function rateLimitCacheKey(request: Request, bucket: string): string {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
  return `https://rate-limit.internal/${encodeURIComponent(bucket)}/${encodeURIComponent(ip)}`
}

async function readWindow(cacheKey: string, windowMs: number, now: number): Promise<RateLimitWindow> {
  const cached = await caches.default.match(cacheKey)
  const stored = cached ? ((await cached.json()) as Partial<RateLimitWindow>) : null
  const windowIsCurrent =
    typeof stored?.windowStart === 'number' && typeof stored.count === 'number' && now - stored.windowStart < windowMs
  return windowIsCurrent
    ? { count: stored.count as number, windowStart: stored.windowStart as number }
    : { count: 0, windowStart: now }
}

function secondsLeftIn(window: RateLimitWindow, windowMs: number, now: number): number {
  return Math.max(1, Math.ceil((window.windowStart + windowMs - now) / 1000))
}

async function writeWindow(cacheKey: string, window: RateLimitWindow, windowMs: number, now: number): Promise<void> {
  await caches.default.put(
    cacheKey,
    new Response(JSON.stringify(window), {
      headers: {
        'Cache-Control': `max-age=${secondsLeftIn(window, windowMs, now)}`,
        'Content-Type': 'application/json',
      },
    })
  )
}

export async function checkRateLimit(
  request: Request,
  endpoint: string
): Promise<{ allowed: boolean; remaining: number }> {
  const { MAX_REQUESTS, WINDOW_SECONDS } = API_CONFIG.RATE_LIMIT
  const windowMs = WINDOW_SECONDS * 1000
  const cacheKey = rateLimitCacheKey(request, endpoint)
  const now = Date.now()

  try {
    const current = await readWindow(cacheKey, windowMs, now)
    if (current.count >= MAX_REQUESTS) return { allowed: false, remaining: 0 }

    const next: RateLimitWindow = { count: current.count + 1, windowStart: current.windowStart }
    await writeWindow(cacheKey, next, windowMs, now)
    return { allowed: true, remaining: MAX_REQUESTS - next.count }
  } catch (err) {
    logger.warn('rate limit cache failed; allowing the request', {
      endpoint,
      error: err instanceof Error ? err.message : 'unknown',
    })
    return { allowed: true, remaining: MAX_REQUESTS }
  }
}

export type FailedAttemptCheck = { allowed: true } | { allowed: false; retryAfterSeconds: number }

export async function checkFailedAttempts(request: Request, bucket: string): Promise<FailedAttemptCheck> {
  const { MAX_FAILURES, WINDOW_SECONDS } = API_CONFIG.AUTH_FAILURES
  const windowMs = WINDOW_SECONDS * 1000
  const now = Date.now()
  try {
    const current = await readWindow(rateLimitCacheKey(request, bucket), windowMs, now)
    if (current.count < MAX_FAILURES) return { allowed: true }
    return { allowed: false, retryAfterSeconds: secondsLeftIn(current, windowMs, now) }
  } catch (err) {
    logger.warn('failed-attempt cache unreadable; refusing the sign-in', {
      bucket,
      error: err instanceof Error ? err.message : 'unknown',
    })
    return { allowed: false, retryAfterSeconds: API_CONFIG.RATE_LIMIT.WINDOW_SECONDS }
  }
}

export async function recordFailedAttempt(request: Request, bucket: string): Promise<void> {
  const windowMs = API_CONFIG.AUTH_FAILURES.WINDOW_SECONDS * 1000
  const cacheKey = rateLimitCacheKey(request, bucket)
  const now = Date.now()
  try {
    const current = await readWindow(cacheKey, windowMs, now)
    await writeWindow(cacheKey, { count: current.count + 1, windowStart: current.windowStart }, windowMs, now)
  } catch (err) {
    logger.warn('failed-attempt cache unwritable', {
      bucket,
      error: err instanceof Error ? err.message : 'unknown',
    })
  }
}

export function rateLimitResponse(headers: Record<string, string> = {}): Response {
  return errorResponse(429, 'Too many requests. Please try again later.', {
    'Retry-After': String(API_CONFIG.RATE_LIMIT.WINDOW_SECONDS),
    ...headers,
  })
}

export async function guardPublicRead(
  request: Request,
  rateLimitBucket: string
): Promise<{ corsHeaders: Record<string, string>; isLocalDev: boolean; error?: Response }> {
  const corsHeaders = getCorsHeaders(request.headers.get('Origin'))
  const isLocalDev = isLocalDevelopment(new URL(request.url))
  if (!isLocalDev) {
    const { allowed } = await checkRateLimit(request, rateLimitBucket)
    if (!allowed) return { corsHeaders, isLocalDev, error: rateLimitResponse(corsHeaders) }
  }
  return { corsHeaders, isLocalDev }
}

export function publicCacheControl(isLocalDev: boolean, maxAgeSeconds: number): string {
  return isLocalDev ? 'no-store' : `public, max-age=${maxAgeSeconds}`
}

export async function withEdgeCache(
  context: { request: Request; waitUntil(promise: Promise<unknown>): void },
  isLocalDev: boolean,
  build: () => Promise<Response>
): Promise<Response> {
  if (isLocalDev) return build()

  const cacheKey = new Request(context.request.url)
  const cached = await caches.default.match(cacheKey)
  if (cached) return cached

  const response = await build()
  const storable = response.ok && response.headers.get('Cache-Control') !== 'no-store'
  if (storable) context.waitUntil(caches.default.put(cacheKey, response.clone()))
  return response
}

export function notionFetch(
  apiKey: string,
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<Response> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Notion-Version': API_CONFIG.NOTION_API_VERSION,
  }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'

  return fetch(`https://api.notion.com/v1/${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
}

interface NotionPaginatedResponse<T> {
  results: T[]
  has_more: boolean
  next_cursor: string | null
}

async function fetchNotionBlockChildren(apiKey: string, blockId: string): Promise<NotionBlock[]> {
  const allResults: NotionBlock[] = []
  let cursor: string | undefined = undefined

  do {
    const query = `page_size=${API_CONFIG.NOTION_PAGE_SIZE}${cursor ? `&start_cursor=${cursor}` : ''}`
    const response = await notionFetch(apiKey, `blocks/${blockId}/children?${query}`)
    if (!response.ok) {
      throw new NotionBlocksError(response.status, blockId, await response.text())
    }
    const data = (await response.json()) as NotionPaginatedResponse<NotionBlock>
    allResults.push(...data.results)
    cursor = data.has_more ? (data.next_cursor ?? undefined) : undefined
  } while (cursor)

  return allResults
}

class NotionBlocksError extends Error {
  constructor(
    readonly status: number,
    readonly blockId: string,
    readonly detail: string
  ) {
    super(`Failed to fetch blocks for ${blockId}`)
  }
}

async function fetchBlockTree(apiKey: string, blockId: string): Promise<NotionBlock[]> {
  const blocks = await fetchNotionBlockChildren(apiKey, blockId)
  return Promise.all(
    blocks.map(async (block) =>
      block.has_children ? { ...block, children: await fetchBlockTree(apiKey, block.id) } : block
    )
  )
}

export async function fetchNotionPageBlocks(
  apiKey: string,
  pageId: string,
  logContext: LogContext
): Promise<NotionBlock[]> {
  try {
    return await fetchBlockTree(apiKey, pageId)
  } catch (err) {
    if (err instanceof NotionBlocksError) {
      logger.error('Failed to fetch blocks', {
        ...logContext,
        pageId,
        status: err.status,
        blockId: err.blockId,
        detail: err.detail,
      })
    }
    throw err
  }
}
