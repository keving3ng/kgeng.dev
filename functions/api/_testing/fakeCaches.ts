import { vi } from 'vitest'

/** In-memory stand-in for the Workers Cache API (used by checkRateLimit). Undo with vi.unstubAllGlobals(). */
export function installFakeCaches(): void {
  const store = new Map<string, Response>()
  vi.stubGlobal('caches', {
    default: {
      match: async (key: string) => store.get(key)?.clone(),
      put: async (key: string, res: Response) => {
        store.set(key, res)
      },
    },
  })
}
