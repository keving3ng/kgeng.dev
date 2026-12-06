import { vi } from 'vitest'

/** In-memory stand-in for the Workers Cache API (rate limiting and withEdgeCache). Undo with vi.unstubAllGlobals(). */
export function installFakeCaches(): void {
  const store = new Map<string, Response>()
  vi.stubGlobal('caches', {
    default: {
      match: async (key: string | Request) => store.get(typeof key === 'string' ? key : key.url)?.clone(),
      put: async (key: string | Request, res: Response) => {
        store.set(typeof key === 'string' ? key : key.url, res)
      },
    },
  })
}
