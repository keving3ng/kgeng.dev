import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPost } from './posts'

describe('getPost', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    [404, 'Post not found'],
    [502, 'Failed to fetch post'],
  ])('maps HTTP %i to "%s"', async (status, message) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status }))
    await expect(getPost('x')).rejects.toThrow(message)
  })
})
