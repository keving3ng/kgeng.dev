import { islandsFor } from './islands'
import { dayFromSerial, daySerial } from './stats'
import type { PublicWorld } from './publicWorld'
import type { WorldData } from '../../world3d/mount'

export const UNNAMED_REGION = 'unnamed'

const DESIGNED_REGIONS = ['workbench', 'bullpen', UNNAMED_REGION, 'vivisualizer', 'kgeng-dev', 'overpour', 'matchamap']

export function toEngineData(world: PublicWorld): WorldData {
  const tiles = [...world.tiles].sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id)
  const names = [...DESIGNED_REGIONS]
  for (const tile of tiles) {
    const region = tile.project ?? UNNAMED_REGION
    if (!names.includes(region)) names.push(region)
  }
  const first = tiles[0]?.day ?? dayFromSerial(0)
  const { cells, lake } = islandsFor(tiles)
  const last = tiles[tiles.length - 1]?.day ?? first
  return {
    first,
    days: daySerial(last) - daySerial(first) + 1,
    names,
    cells: tiles.map((tile) => cells.get(tile.id) ?? [tile.q, tile.r]),
    lake,
    ships: tiles.map((tile) => [daySerial(tile.day) - daySerial(first), names.indexOf(tile.project ?? UNNAMED_REGION)]),
  }
}
