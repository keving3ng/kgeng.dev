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

export function buildWorld(plan: WorldPlan, ships: { p: number }[], names: string[]): { tiles: DesignedTile[] }
