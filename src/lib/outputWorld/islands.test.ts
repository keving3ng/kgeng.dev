import { describe, expect, it } from 'vitest'
import { islandsFor } from './islands'
import { cellKey } from './layout'

const PLACES: [string | null, number][] = [
  [null, 260],
  ['bullpen', 260],
  ['workbench', 180],
  ['vivisualizer', 80],
  ['kegclaude', 40],
  ['kgeng-dev', 160],
  ['keg-discord', 60],
  ['new-project', 30],
]
const LONGEST = Math.max(...PLACES.map(([, count]) => count))
const STEPS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]

const tiles = Array.from({ length: LONGEST }, (_, turn) => PLACES.filter(([, count]) => turn < count).map(([project]) => project))
  .flat()
  .map((project, i) => ({ id: i + 1, project, day: '2026-12-01', q: 0, r: 0 }))

describe('islandsFor', () => {
  it('gives every change its own cell, off the lagoon, with water between projects', () => {
    const { cells, lake } = islandsFor(tiles)
    const owners = new Map(tiles.map((tile) => [cellKey(...(cells.get(tile.id) ?? [0, 0])), tile.project]))
    expect(owners.size).toBe(tiles.length)
    for (const [q, r] of lake) expect(owners.has(cellKey(q, r))).toBe(false)
    for (const tile of tiles) {
      const [q, r] = cells.get(tile.id) ?? [0, 0]
      const strangers = STEPS.map(([dq, dr]) => owners.get(cellKey(q + dq, r + dr))).filter((owner) => owner !== undefined && owner !== tile.project)
      expect(strangers).toEqual([])
    }
  })

  it('never moves a change already on the map when later ones arrive, whatever order they are listed in', () => {
    const early = islandsFor(tiles.slice(0, 400)).cells
    const later = islandsFor([...tiles].reverse()).cells
    for (const [id, cell] of early) expect(later.get(id)).toEqual(cell)
  })
})
