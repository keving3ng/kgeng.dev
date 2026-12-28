import { isAllowedImageUrl, checkRateLimit, isLocalDevelopment, logger, notionFetch } from '../_shared'
import { PublishedImageEnv, isPublishedImage } from './_published'

interface Env extends PublishedImageEnv {
  IMAGES: R2Bucket
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const blockId = context.params.blockId as string
  const { NOTION_API_KEY, IMAGES } = context.env
  const isLocalDev = isLocalDevelopment(new URL(context.request.url))

  if (!NOTION_API_KEY) {
    return new Response('Server configuration error', { status: 500 })
  }

  if (!isLocalDev) {
    const { allowed } = await checkRateLimit(context.request, 'image')
    if (!allowed) {
      return new Response('Too many requests', { status: 429, headers: { 'Retry-After': '60' } })
    }
  }

  try {
    if (!(await isPublishedImage(context.env, blockId))) {
      return new Response('Image not found', { status: 404 })
    }
  } catch (e) {
    logger.error('Could not check where an image belongs', { endpoint: 'image', blockId, detail: String(e) })
    return new Response('Failed to check image', { status: 502 })
  }

  try {
    const cached = await IMAGES.get(blockId)
    if (cached) {
      return new Response(cached.body, {
        headers: {
          'Content-Type': cached.httpMetadata?.contentType || 'image/jpeg',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      })
    }
  } catch (e) {
    logger.warn('R2 cache read error', { endpoint: 'image', blockId, detail: String(e) })
  }

  const blockResponse = await notionFetch(NOTION_API_KEY, `blocks/${blockId}`)

  if (!blockResponse.ok) {
    const errorText = await blockResponse.text()
    logger.error('Notion block fetch error', { endpoint: 'image', status: blockResponse.status, blockId, detail: errorText })
    return new Response('Block not found', { status: 404 })
  }

  const block = (await blockResponse.json()) as {
    type: string
    image?: {
      type: 'file' | 'external'
      file?: { url: string }
      external?: { url: string }
    }
  }

  if (block.type !== 'image' || !block.image) {
    return new Response('Not an image block', { status: 400 })
  }

  const imageUrl =
    block.image.type === 'file'
      ? block.image.file?.url
      : block.image.external?.url

  if (!imageUrl) {
    return new Response('No image URL found', { status: 404 })
  }

  if (!isAllowedImageUrl(imageUrl)) {
    logger.warn('Blocked image from untrusted domain', { endpoint: 'image', blockId, url: imageUrl })
    return new Response('Image source not allowed', { status: 403 })
  }

  const imageResponse = await fetch(imageUrl)

  if (!imageResponse.ok) {
    return new Response('Failed to fetch image', { status: 502 })
  }

  const imageBuffer = await imageResponse.arrayBuffer()
  const contentType = imageResponse.headers.get('Content-Type') || 'image/jpeg'

  try {
    context.waitUntil(
      IMAGES.put(blockId, imageBuffer, {
        httpMetadata: { contentType },
      })
    )
  } catch (e) {
    logger.warn('R2 cache write error', { endpoint: 'image', blockId, detail: String(e) })
  }

  return new Response(imageBuffer, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
