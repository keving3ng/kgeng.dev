import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeCaches } from './_testing/fakeCaches'
import { checkRateLimit } from './_shared'
import { API_CONFIG } from './config'

const { MAX_REQUESTS } = API_CONFIG.RATE_LIMIT
const WINDOW_MS = API_CONFIG.RATE_LIMIT.WINDOW_SECONDS * 1000

async function ask(ip = '203.0.113.7'): Promise<boolean> {
  const request = new Request('https://kgeng.dev/api/x', { headers: { 'CF-Connecting-IP': ip } })
  return (await checkRateLimit(request, 'x')).allowed
}

describe('checkRateLimit', () => {
  beforeEach(() => void (installFakeCaches(), vi.useFakeTimers()))
  afterEach(() => void (vi.useRealTimers(), vi.unstubAllGlobals()))

  it('a page polling once a window for two hours is never refused', async () => {
    for (let minute = 0; minute < 120; minute++) {
      expect(await ask()).toBe(true)
      vi.advanceTimersByTime(WINDOW_MS)
    }
  })

  it('refuses past the limit, per address, until the window ends even while it keeps asking', async () => {
    for (let i = 0; i < MAX_REQUESTS; i++) expect(await ask()).toBe(true)
    expect(await ask()).toBe(false)
    expect(await ask('198.51.100.1')).toBe(true)
    vi.advanceTimersByTime(WINDOW_MS / 2)
    expect(await ask()).toBe(false)
    vi.advanceTimersByTime(WINDOW_MS / 2)
    expect(await ask()).toBe(true)
  })

  // Bug prevented: a broken cache silently turned the limit off with nothing in the logs.
  it('lets the request through but logs when the cache fails', async () => {
    vi.stubGlobal('caches', { default: { match: async () => { throw new Error('cache down') }, put: async () => {} } })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await ask()).toBe(true)
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })
})
