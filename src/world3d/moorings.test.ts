import { describe, expect, it } from 'vitest'
import { key, toCell, toWorld } from './hexgrid'
import { mooringFor, sailTowards } from './moorings'

const origin = { x: 0, z: 0 }
const ground = [[0, 0], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].map(([q, r]) => ({ cell: key(q, r), at: toWorld(q, r) }))
const isLand = (cell: string) => ground.some((tile) => tile.cell === cell)
const isLandAt = (x: number, z: number) => isLand(key(...toCell(x, z)))
const coast = ground.map(({ at: [x, z] }) => ({ x, z }))

describe('boats', () => {
  it('moor on open water beside their island, apart from other boats, and nowhere when there is none', () => {
    const berth = mooringFor(coast, isLand, origin, []) ?? origin
    const second = mooringFor(coast, isLand, origin, [berth]) ?? berth
    for (const spot of [berth, second]) expect(isLandAt(spot.x, spot.z)).toBe(false)
    expect(Math.hypot(second.x - berth.x, second.z - berth.z)).toBeGreaterThan(4)
    expect(mooringFor(coast, () => true, origin, [])).toBeNull()
  })

  it('never cross land on the way to a new berth', () => {
    const berth = { x: 8, z: 0 }
    let boat = { x: -8, z: 0 }
    for (let frame = 0; frame < 200; frame++) {
      boat = sailTowards(berth, boat, isLandAt)
      expect(isLandAt(boat.x, boat.z)).toBe(false)
    }
    expect(boat.x).toBeCloseTo(berth.x)
  })
})
