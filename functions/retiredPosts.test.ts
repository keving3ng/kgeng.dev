import { describe, expect, it, vi } from 'vitest'
import { onRequest } from './post/[slug]'

type Context = Parameters<typeof onRequest>[0]

describe('retired leon posts (SITE-93)', () => {
  it.each(['the-night-every-run-failed-in-five-seconds', 'notes-that-say-stop-dont-stop-anything'])(
    'sends /post/%s to /bullpen temporarily',
    async (slug) => {
      const next = vi.fn()
      const context = { params: { slug }, request: new Request(`https://kgeng.dev/post/${slug}`), env: {}, next }
      const response = await onRequest(context as unknown as Context)
      expect(response.status).toBe(302)
      expect(response.headers.get('Location')).toBe('https://kgeng.dev/bullpen')
      expect(next).not.toHaveBeenCalled()
    },
  )
})
