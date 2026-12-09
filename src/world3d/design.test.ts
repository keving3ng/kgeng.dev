import { describe, expect, it } from 'vitest'
import { toEngineData } from '../lib/outputWorld/engineData'
import { placeNewTiles } from '../lib/outputWorld/layout'
import type { PublicWorld } from '../lib/outputWorld/publicWorld'
import { buildWorld } from './design'

const PROJECTS: [string | null, number][] = [
  ['workbench', 14],
  ['bullpen', 12],
  [null, 10],
  ['vivisualizer', 10],
  ['kgeng-dev', 8],
  ['overpour', 7],
  ['matchamap', 7],
  ['kwant', 2],
  ['claudespace', 1],
]

function worldFrom(projects: [string | null, number][]): PublicWorld {
  const changes = projects.flatMap(([project, count], i) =>
    Array.from({ length: count }, () => ({ project, day: `2026-11-${String(10 + i).padStart(2, '0')}` })),
  )
  const tiles = placeNewTiles([], changes).map((tile, id) => ({ id: id + 1, ...tile }))
  return { tiles, totals: { changes: tiles.length, days: projects.length }, streaks: { current: 0, best: 0 }, updated: null }
}

function design(world: PublicWorld) {
  const data = toEngineData(world)
  return { data, built: buildWorld({ cells: data.cells, lake: data.lake }, data.ships.map(([, p]) => ({ p })), data.names) }
}

describe('buildWorld', () => {
  it('keeps every tile on its saved cell', () => {
    const { data, built } = design(worldFrom(PROJECTS))
    expect(built.tiles.map((tile) => [tile.q, tile.r])).toEqual(data.cells)
  })

  it.each([
    ['one tile', PROJECTS.slice(0, 1).map(([p]): [string | null, number] => [p, 1])],
    ['a few tiles in every place', PROJECTS.map(([p]): [string | null, number] => [p, 2])],
    ['no bullpen and no lake', PROJECTS.filter(([p]) => p !== 'bullpen' && p !== 'vivisualizer')],
    ['only unnamed land', [[null, 12]] as [string | null, number][]],
  ])('designs a world for %s without failing', (_label, projects) => {
    const world = worldFrom(projects)
    expect(design(world).built.tiles).toHaveLength(world.tiles.length)
  })
})
