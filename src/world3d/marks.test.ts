import { describe, expect, it } from 'vitest'
import { marksFor } from './marks'

describe('marksFor', () => {
  it('marks the first change, every 500th, and open ground on the busiest day', () => {
    const perDay = [2, 700, 300]
    const ships = perDay.flatMap((count, day) => Array.from({ length: count }, () => day)).map((day, i) => ({ i, day }))
    const marks = marksFor(ships, perDay, (i) => i > 5)
    expect([...marks].map(([i, mark]) => [i, mark.text]).sort((a, b) => Number(a[0]) - Number(b[0]))).toEqual([
      [0, 'first change'],
      [6, 'busiest day, 700 shipped'],
      [499, '500th change'],
      [999, '1000th change'],
    ])
  })

  it('marks nothing on an empty map', () => {
    expect(marksFor([], [], () => true).size).toBe(0)
  })
})
