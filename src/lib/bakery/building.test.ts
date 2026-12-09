import { describe, expect, it } from 'vitest'
import { FLOOR, INDOOR_ROOMS, planBuilding, ROOM_HEIGHT, ROOM_IDS, ROOM_WIDTH, roofOver, roomAt } from './building'

const STREET_LINE = ['cafe', 'orders', 'bakeA', 'bakeB', 'dock'] as const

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

  it('walks an order along the street floor, down to the oven and back up to the dock on wide screens', () => {
    const { rooms, ground } = planBuilding(4)
    const xs = STREET_LINE.map((id) => rooms[id].x)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    STREET_LINE.forEach((id) => expect(rooms[id].y).toBe(rooms.cafe.y))
    expect(rooms.cafe.y + ROOM_HEIGHT).toBeLessThan(ground)
    expect(rooms.oven.y).toBeGreaterThan(ground)
    expect(rooms.oven.x).toBe(rooms.bakeA.x)
  })

  it('is no more than five rooms wide on wide screens', () => {
    expect(planBuilding(4).width).toBeLessThan(ROOM_WIDTH * 6)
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

describe('roofOver', () => {
  it('stands things on the highest roof above them', () => {
    const building = planBuilding(4)
    const { rooms } = building
    expect(roofOver(building, rooms.founder.x + 10)).toBeLessThan(roofOver(building, rooms.gym.x + 10))
    expect(roofOver(building, rooms.gym.x + 10)).toBeLessThan(roofOver(building, rooms.dock.x + 10))
  })
})
