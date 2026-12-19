import { vi } from 'vitest'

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
