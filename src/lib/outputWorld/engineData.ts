/** Turns the public world into the input of the 3D engine (src/world3d/mount.js). */
import { LAKE_CELLS } from './layout'
import { dayFromSerial, daySerial } from './stats'
import type { PublicWorld } from './publicWorld'
import type { WorldData } from '../../world3d/mount'

/** Region id for tiles that belong to no approved project. */
export const UNNAMED_REGION = 'unnamed'

/**
 * The engine designs these seven places by name and expects them first, in this order, whether or not
 * they have tiles yet. Other projects follow in the order they first ship.
 */
const DESIGNED_REGIONS = ['workbench', 'bullpen', UNNAMED_REGION, 'vivisualizer', 'kgeng-dev', 'overpour', 'matchamap']

export function toEngineData(world: PublicWorld): WorldData {
  const tiles = [...world.tiles].sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id)
  const names = [...DESIGNED_REGIONS]
  for (const tile of tiles) {
    const region = tile.project ?? UNNAMED_REGION
    if (!names.includes(region)) names.push(region)
  }
  const first = tiles[0]?.day ?? dayFromSerial(0)
  const last = tiles[tiles.length - 1]?.day ?? first
  return {
    first,
    days: daySerial(last) - daySerial(first) + 1,
    names,
    cells: tiles.map((tile) => [tile.q, tile.r]),
    lake: LAKE_CELLS.map(([q, r]) => [q, r]),
    ships: tiles.map((tile) => [daySerial(tile.day) - daySerial(first), names.indexOf(tile.project ?? UNNAMED_REGION)]),
  }
}
