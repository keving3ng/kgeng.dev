import { describe, expect, it } from 'vitest'
import { FLOOR, INDOOR_ROOMS, planBuilding, ROOM_HEIGHT, ROOM_IDS, ROOM_WIDTH, roomAt, stairOffset } from './building'

const ORDER_LINE = ['cafe', 'orders', 'bakeA', 'bakeB', 'oven', 'dock'] as const

describe('planBuilding', () => {
  it.each([2, 4] as const)('gives every room its own space with %i columns', (columns) => {
    const { rooms } = planBuilding(columns)
    INDOOR_ROOMS.forEach((a) => {
      INDOOR_ROOMS.filter((b) => b !== a).forEach((b) => {
        const overlaps = Math.abs(rooms[a].x - rooms[b].x) < ROOM_WIDTH && Math.abs(rooms[a].y - rooms[b].y) < ROOM_HEIGHT
        expect(overlaps, `${a} and ${b}`).toBe(false)
      })
    })
  })

  it('puts the whole order line on the street floor, left to right, on wide screens', () => {
    const { rooms, ground } = planBuilding(4)
    const xs = ORDER_LINE.map((id) => rooms[id].x)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    ORDER_LINE.forEach((id) => expect(rooms[id].y).toBe(rooms.cafe.y))
    expect(rooms.cafe.y + ROOM_HEIGHT).toBeLessThan(ground)
  })

  it.each([2, 4] as const)('keeps attic, second floor, street and basement in order with %i columns', (columns) => {
    const { rooms, ground } = planBuilding(columns)
    expect(rooms.founder.y).toBeLessThan(rooms.leon.y)
    expect(rooms.leon.y).toBeLessThan(rooms.cafe.y)
    expect(rooms.dock.y + ROOM_HEIGHT).toBeLessThan(ground)
    expect(rooms.pong.y).toBeGreaterThan(ground)
  })

  it.each([2, 4] as const)('keeps leon next to the press desk and the two bakers side by side with %i columns', (columns) => {
    const { rooms } = planBuilding(columns)
    expect(rooms.press).toEqual({ x: rooms.leon.x + ROOM_WIDTH, y: rooms.leon.y })
    expect(rooms.bakeB).toEqual({ x: rooms.bakeA.x + ROOM_WIDTH, y: rooms.bakeA.y })
  })

  it.each([2, 4] as const)('stands the roof spots on a real floor level with %i columns', (columns) => {
    const { rooms, floorLevels } = planBuilding(columns)
    expect(floorLevels).toContain(rooms.court.y + FLOOR)
    expect(floorLevels).toContain(rooms.garden.y + FLOOR)
  })
})

describe('roomAt', () => {
  it.each([2, 4] as const)('finds every room from its middle with %i columns', (columns) => {
    const building = planBuilding(columns)
    ROOM_IDS.forEach((id) => {
      const { x, y } = building.rooms[id]
      expect(roomAt(building, { x: x + ROOM_WIDTH / 2, y: y + FLOOR - 20 })).toBe(id)
    })
  })

  it('drops people in empty sky and on the pavement outside', () => {
    const building = planBuilding(4)
    expect(roomAt(building, { x: building.rooms.dock.x + 150, y: building.rooms.founder.y + 40 })).toBeNull()
    expect(roomAt(building, { x: building.width + 200, y: building.ground - 10 })).toBeNull()
  })
})

describe('stairOffset', () => {
  it('zigzags between the floors and faces the way the flight goes', () => {
    const building = planBuilding(4)
    const [, second, street] = building.floorLevels
    const low = stairOffset(building, street - 10)
    const high = stairOffset(building, second + 10)
    expect(Math.sign(low.x)).not.toBe(Math.sign(high.x))
    expect(stairOffset(building, (street + second) / 2).x).toBeCloseTo(0)
  })
})
