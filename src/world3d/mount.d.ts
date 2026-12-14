/** Types for the 3D world engine. The engine itself is plain JavaScript (see mount.js). */

export interface WorldData {
  /** First ship day, YYYY-MM-DD. */
  first: string
  /** Days from the first ship day to the last, inclusive. */
  days: number
  /** One region id per project: a project key or "unnamed". */
  names: string[]
  /** Map cell of each tile, in replay order. */
  cells: [number, number][]
  /** Cells that stay water. */
  lake: [number, number][]
  /** Per tile, in the same order: [day index, index into names]. */
  ships: [number, number][]
}

export interface WorldUrls {
  models: string
  index: string
  atlas: string
}

export interface WorldHandle {
  /** Stops the frame loop, removes listeners and frees the WebGL context. */
  destroy(): void
  /** Handles for browser checks; only exposed on the page in development. */
  debug: Record<string, unknown>
}

export interface WorldOptions {
  data: WorldData
  urls: WorldUrls
  /** Called when a tile is picked: its region id and how many of that region's changes the replay has shown. */
  onProject: (region: string, count: number) => void
}

export function mountWorld(root: HTMLElement, options: WorldOptions): Promise<WorldHandle>
