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

export interface WaterBox {
  x0: number
  z0: number
  w: number
  h: number
  shadow: number
}

export function waterBox(bounds: { minX: number; maxX: number; minZ: number; maxZ: number; farthest?: number }): WaterBox

export function buildWorld(
  plan: WorldPlan,
  ships: { p: number }[],
  names: string[],
): { tiles: (DesignedTile & { x: number; z: number })[]; water: WaterBox }
