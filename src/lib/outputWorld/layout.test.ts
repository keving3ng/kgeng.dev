import { describe, expect, it } from 'vitest'
import type { FeedChange } from './feed'
import { cellKey, LAKE_CELLS, placeNewTiles, type PlacedTile } from './layout'

const NEIGHBOURS = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
]

function change(project: string | null, day: string, count = 1): FeedChange[] {
  return Array.from({ length: count }, () => ({ project, day }))
}

/** A small island: four approved projects and the unnamed bucket over three days. */
const FIRST_DAYS: FeedChange[] = [
  ...change('workbench', '2026-10-21', 6),
  ...change(null, '2026-10-21', 4),
  ...change('bullpen', '2026-10-22', 5),
  ...change('vivisualizer', '2026-10-22', 4),
  ...change('kgeng-dev', '2026-10-23', 4),
  ...change('workbench', '2026-10-23', 3),
]

function island(): PlacedTile[] {
  return placeNewTiles([], FIRST_DAYS)
}

function touchesLand(tile: PlacedTile, others: readonly PlacedTile[]): boolean {
  return NEIGHBOURS.some(([dq, dr]) => others.some((other) => other.q === tile.q + dq && other.r === tile.r + dr))
}

describe('placeNewTiles', () => {
  it('gives one tile per change, none overlapping, none in the lake, all connected', () => {
    const tiles = island()
    const cells = tiles.map((tile) => cellKey(tile.q, tile.r))
    expect(tiles).toHaveLength(FIRST_DAYS.length)
    expect(new Set(cells).size).toBe(tiles.length)
    for (const [q, r] of LAKE_CELLS) expect(cells).not.toContain(cellKey(q, r))
    tiles.forEach((tile, i) => {
      if (i > 0) expect(touchesLand(tile, tiles.slice(0, i))).toBe(true)
    })
  })

  it('places the same tiles for the same feed, whatever order the feed lists them in', () => {
    expect(placeNewTiles([], [...FIRST_DAYS].reverse())).toEqual(island())
  })

  it('never moves a placed tile when new changes arrive', () => {
    const before = island()
    const more = [...FIRST_DAYS, ...change('bullpen', '2026-10-24', 6), ...change('kgeng-dev', '2026-10-24', 2)]
    const added = placeNewTiles(before, more)
    expect(added).toHaveLength(8)
    expect(added.every((tile) => tile.day === '2026-10-24')).toBe(true)
    const all = [...before, ...added]
    expect(new Set(all.map((tile) => cellKey(tile.q, tile.r))).size).toBe(all.length)
    added.forEach((tile, i) => expect(touchesLand(tile, [...before, ...added.slice(0, i)])).toBe(true))
  })

  it('adds nothing when the feed is already placed or has shrunk', () => {
    const before = island()
    expect(placeNewTiles(before, FIRST_DAYS)).toEqual([])
    expect(placeNewTiles(before, FIRST_DAYS.slice(0, 5))).toEqual([])
  })

  it('gives a project its first tile next to existing land, with the rest untouched', () => {
    const before = island()
    const [first, ...others] = placeNewTiles(before, [...FIRST_DAYS, ...change('overpour', '2026-10-25')])
    expect(others).toEqual([])
    expect(first).toMatchObject({ project: 'overpour', day: '2026-10-25' })
    expect(touchesLand(first, before)).toBe(true)
  })

  it('puts an approved project added later on its own side of the map', () => {
    const before = island()
    const [late] = placeNewTiles(before, [...FIRST_DAYS, ...change('claudespace', '2026-10-25')])
    const southEdge = Math.max(...before.map((tile) => tile.r))
    expect(late.project).toBe('claudespace')
    expect(late.r).toBeGreaterThanOrEqual(southEdge - 1)
  })

  it('starts an empty map near the first project\'s anchor', () => {
    const [tile] = placeNewTiles([], change('workbench', '2026-10-21'))
    expect(tile.q + tile.r / 2).toBeLessThan(-3)
  })
})
