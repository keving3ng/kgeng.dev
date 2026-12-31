export interface Spot {
  x: number
  z: number
}

export function mooringFor(coast: Spot[], isLand: (key: string) => boolean, center: Spot, taken: Spot[]): Spot | null
export function sailTowards(berth: Spot, boat: Spot | null, isLandAt: (x: number, z: number) => boolean): Spot
