import { describe, expect, it } from 'vitest'
import { MAX_BEATS, planReplay, REPLAY_WINDOWS, type ShipLogEntry } from './replay'

const LAST_DAY = '2026-12-07'
const LOG: ShipLogEntry[] = [
  ['2025-07-19', 'kgeng-dev', 900],
  ['2026-12-05', 'vivoot', 2],
  ['2026-12-07', 'bullpen', 2],
  ['2026-12-07', 'kegrun', 1],
  ['2026-12-07', 'kwant', 5],
]

describe('planReplay', () => {
  it('plays every ship of a short window, taking turns, and leaves kwant out', () => {
    const { total, beats } = planReplay(LOG, 1, LAST_DAY)
    expect(total).toBe(3)
    expect(beats.map(({ bakers }) => bakers)).toEqual([[{ id: 'bullpen', count: 1 }], [{ id: 'kegrun', count: 1 }], [{ id: 'bullpen', count: 1 }]])
  })

  it('counts days back from the last one, that day included', () => {
    expect([2, 3].map((days) => planReplay(LOG, days, LAST_DAY).total)).toEqual([3, 5])
  })

  it.each(REPLAY_WINDOWS.map(({ label, days }) => [label, days]))('%s finishes in under a minute without losing anything', (_label, days) => {
    const { seconds, total, beats } = planReplay(LOG, Number(days), LAST_DAY)
    expect(seconds).toBeLessThan(60)
    expect(beats.length).toBeLessThanOrEqual(MAX_BEATS)
    expect(beats.flatMap(({ bakers }) => bakers).reduce((sum, { count }) => sum + count, 0)).toBe(total)
  })
})
