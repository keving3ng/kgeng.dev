// Shared utilities for API security

import { API_CONFIG } from './config'
import { NotionBlock } from './types/notion'

/**
 * Structured logger for consistent log formatting
 */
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

/**
 * Check if request is from local development environment
 */
export function isLocalDevelopment(url: URL): boolean {
  return url.hostname === 'localhost' || url.hostname === '127.0.0.1'
}

/**
 * Get CORS headers with origin validation
 */
export function getCorsHeaders(requestOrigin: string | null): Record<string, string> {
  const origin = requestOrigin && ALLOWED_ORIGINS.includes(requestOrigin)
    ? requestOrigin
    : ALLOWED_ORIGINS[0]

  return {
    'Access-Control-Allow-Origin': origin,
    'Vary': 'Origin',
  }
}

/**
 * Allowed domains for image proxying
 */
const ALLOWED_IMAGE_DOMAINS = [
  'prod-files-secure.s3.us-west-2.amazonaws.com',
  's3.us-west-2.amazonaws.com',
  'secure.notion-static.com',
  'images.unsplash.com',
]

/**
 * Validate that an image URL is from an allowed domain
 */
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

/**
 * JSON response with the given status and headers (CORS, Cache-Control, ...).
 */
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

/**
 * Create a JSON error response with sanitized message
 */
export function errorResponse(
  status: number,
  publicMessage: string,
  headers: Record<string, string> = {}
): Response {
  return jsonResponse({ error: publicMessage }, status, headers)
}

/**
 * Parse a JSON-encoded string array column (tags, map keys); anything else becomes [].
 */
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

/**
 * Per-IP rate limit with a fixed window, kept in the Cloudflare Cache API.
 * Each address may make MAX_REQUESTS requests per WINDOW_SECONDS window; the window starts at its
 * first request and ends on its own, however often the address keeps asking. Refused requests are
 * not counted.
 */
export async function checkRateLimit(
  request: Request,
  endpoint: string
): Promise<{ allowed: boolean; remaining: number }> {
  const { MAX_REQUESTS, WINDOW_SECONDS } = API_CONFIG.RATE_LIMIT
  const windowMs = WINDOW_SECONDS * 1000
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
  const cacheKey = `https://rate-limit.internal/${endpoint}/${ip}`
  const cache = caches.default
  const now = Date.now()

  try {
    const cached = await cache.match(cacheKey)
    const stored = cached ? ((await cached.json()) as Partial<RateLimitWindow>) : null
    const windowIsCurrent =
      typeof stored?.windowStart === 'number' && typeof stored.count === 'number' && now - stored.windowStart < windowMs
    const current: RateLimitWindow = windowIsCurrent
      ? { count: stored.count as number, windowStart: stored.windowStart as number }
      : { count: 0, windowStart: now }

    if (current.count >= MAX_REQUESTS) return { allowed: false, remaining: 0 }

    const next: RateLimitWindow = { count: current.count + 1, windowStart: current.windowStart }
    const secondsLeft = Math.max(1, Math.ceil((next.windowStart + windowMs - now) / 1000))
    await cache.put(
      cacheKey,
      new Response(JSON.stringify(next), {
        headers: { 'Cache-Control': `max-age=${secondsLeft}`, 'Content-Type': 'application/json' },
      })
    )
    return { allowed: true, remaining: MAX_REQUESTS - next.count }
  } catch (err) {
    // On cache error, allow the request
    logger.warn('rate limit cache failed; allowing the request', {
      endpoint,
      error: err instanceof Error ? err.message : 'unknown',
    })
    return { allowed: true, remaining: MAX_REQUESTS }
  }
}

/**
 * Create a 429 rate limit response
 */
export function rateLimitResponse(headers: Record<string, string> = {}): Response {
  return errorResponse(429, 'Too many requests. Please try again later.', {
    'Retry-After': String(API_CONFIG.RATE_LIMIT.WINDOW_SECONDS),
    ...headers,
  })
}

/**
 * Common preamble for public GET endpoints: CORS headers, then the per-IP rate limit
 * (skipped in local development). Returns `error` when the request must be refused.
 */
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

/** `Cache-Control` value for a public JSON response: no caching in local development. */
export function publicCacheControl(isLocalDev: boolean, maxAgeSeconds: number): string {
  return isLocalDev ? 'no-store' : `public, max-age=${maxAgeSeconds}`
}

/**
 * Serve a GET from the Workers edge cache when present; otherwise build the response and
 * cache it (successful responses only). Bypassed entirely in local development.
 */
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
  if (response.ok) context.waitUntil(caches.default.put(cacheKey, response.clone()))
  return response
}

/**
 * Call the Notion REST API (`path` is relative to https://api.notion.com/v1).
 */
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

/**
 * Notion API pagination response type
 */
interface NotionPaginatedResponse<T> {
  results: T[]
  has_more: boolean
  next_cursor: string | null
}

/**
 * Options for fetching Notion block children
 */
interface FetchBlockChildrenOptions {
  blockId: string
  apiKey: string
  onError?: (status: number, error: string) => void
}

/**
 * Fetch all children of a Notion block with pagination
 * Returns all results, handling pagination automatically
 */
export async function fetchNotionBlockChildren<T = unknown>(
  options: FetchBlockChildrenOptions
): Promise<T[]> {
  const { blockId, apiKey, onError } = options
  const allResults: T[] = []
  let cursor: string | undefined = undefined

  do {
    const query = `page_size=${API_CONFIG.NOTION_PAGE_SIZE}${cursor ? `&start_cursor=${cursor}` : ''}`
    const response = await notionFetch(apiKey, `blocks/${blockId}/children?${query}`)

    if (!response.ok) {
      const errorText = await response.text()
      onError?.(response.status, errorText)
      break // Return partial results
    }

    const data = (await response.json()) as NotionPaginatedResponse<T>
    allResults.push(...data.results)
    cursor = data.has_more ? (data.next_cursor ?? undefined) : undefined
  } while (cursor)

  return allResults
}

/**
 * Recursively fetch and attach children for all blocks that have them.
 */
async function enrichBlocksWithChildren(
  blocks: NotionBlock[],
  apiKey: string,
  onError: (status: number, blockId: string, error: string) => void
): Promise<NotionBlock[]> {
  return Promise.all(
    blocks.map(async (block) => {
      if (!block.has_children) return block
      const children = await fetchNotionBlockChildren<NotionBlock>({
        blockId: block.id,
        apiKey,
        onError: (status, detail) => onError(status, block.id, detail),
      })
      return { ...block, children: await enrichBlocksWithChildren(children, apiKey, onError) }
    })
  )
}

/**
 * Fetch a page's full block tree (all pages of top-level blocks, children nested recursively).
 * Throws when the top-level fetch fails before returning any block; child fetch failures are
 * logged and leave that block without children. `logContext` is added to every log line.
 */
export async function fetchNotionPageBlocks(
  apiKey: string,
  pageId: string,
  logContext: LogContext
): Promise<NotionBlock[]> {
  let failed = false
  const blocks = await fetchNotionBlockChildren<NotionBlock>({
    blockId: pageId,
    apiKey,
    onError: (status, detail) => {
      failed = true
      logger.error('Failed to fetch blocks', { ...logContext, status, pageId, detail })
    },
  })

  if (failed && blocks.length === 0) {
    throw new Error(`Failed to fetch blocks for page ${pageId}`)
  }

  return enrichBlocksWithChildren(blocks, apiKey, (status, blockId, detail) => {
    logger.warn('Failed to fetch block children', { ...logContext, status, blockId, detail })
  })
}
