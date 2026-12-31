import { describe, expect, it } from 'vitest'
import { toEngineData } from './engineData'
import type { PublicWorld } from './publicWorld'
import { openingHeadline } from '../../world3d/headline'

function world(tiles: PublicWorld['tiles']): PublicWorld {
  return { tiles, totals: { changes: tiles.length, days: 2 }, streaks: { current: 0, best: 0 }, updated: null }
}

describe('toEngineData', () => {
  it('replays tiles by day, keeps tiles on their own project island, gives unnamed land its own region and opens on the last day (SITE-55)', () => {
    const data = toEngineData(
      world([
        { id: 3, project: 'kwant', day: '2026-12-02', q: 5, r: 5 },
        { id: 1, project: null, day: '2026-12-01', q: 1, r: 2 },
        { id: 4, project: 'bullpen', day: '2026-12-01', q: 3, r: 4 },
      ]),
    )
    expect(data.first).toBe('2026-12-01')
    expect(data.days).toBe(2)
    expect(new Set(data.cells.map(String)).size).toBe(3)
    expect(data.ships.map(([day, p]) => [day, data.names[p]])).toEqual([[0, 'unnamed'], [0, 'bullpen'], [1, 'kwant']])
    expect(openingHeadline(data)).toEqual({ date: 'dec 2', count: '1 change shipped' })
  })
})
