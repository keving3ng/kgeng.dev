export interface WorldData {
  first: string
  days: number
  names: string[]
  cells: [number, number][]
  lake: [number, number][]
  ships: [number, number][]
}

export interface WorldUrls {
  models: string
  index: string
  atlas: string
}

export interface WorldHandle {
  destroy(): void
  debug: Record<string, unknown>
}

export interface WorldOptions {
  data: WorldData
  urls: WorldUrls
  onProject: (region: string, count: number) => void
  onPick: (ship: number | null) => void
}

export function mountWorld(root: HTMLElement, options: WorldOptions): Promise<WorldHandle>
