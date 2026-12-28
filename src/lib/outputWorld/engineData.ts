import { LAKE_CELLS } from './layout'
import { dayFromSerial, daySerial } from './stats'
import type { PublicTile, PublicWorld } from './publicWorld'
import type { WorldData } from '../../world3d/mount'

export const UNNAMED_REGION = 'unnamed'

const DESIGNED_REGIONS = ['workbench', 'bullpen', UNNAMED_REGION, 'vivisualizer', 'kgeng-dev', 'overpour', 'matchamap']

export function tilesInShipOrder(world: PublicWorld): PublicTile[] {
  return [...world.tiles].sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id)
}

export function toEngineData(world: PublicWorld): WorldData {
  const tiles = tilesInShipOrder(world)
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
