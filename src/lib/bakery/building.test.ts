import { describe, expect, it } from 'vitest'
import { planBuilding, ROOM_HEIGHT } from './building'

describe('planBuilding', () => {
  it.each([2, 4] as const)('puts orders right above the bakery with %i columns', (columns) => {
    const { rooms } = planBuilding(columns)
    expect(rooms.orders.x).toBe(rooms.bakeA.x)
    expect(rooms.bakeA.y - rooms.orders.y).toBeGreaterThan(ROOM_HEIGHT)
    expect(rooms.bakeA.y - rooms.orders.y).toBeLessThan(ROOM_HEIGHT * 1.2)
  })
})
