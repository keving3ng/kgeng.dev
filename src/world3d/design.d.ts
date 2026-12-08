export interface WorldPlan {
  cells: [number, number][]
  lake: [number, number][]
}

export interface DesignedTile {
  q: number
  r: number
  p: number
  props: { m: string }[]
}

/** Designs terrain, roads, river and props for the tiles. `ships[i].p` is the project index of tile i. */
export function buildWorld(plan: WorldPlan, ships: { p: number }[], names: string[]): { tiles: DesignedTile[] }
