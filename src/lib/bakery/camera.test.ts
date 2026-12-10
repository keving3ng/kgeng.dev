import { describe, expect, it } from 'vitest'
import { planBuilding, ROOM_WIDTH, FLOOR } from './building'
import { buildingView, closeUp, fly, startFlight, type View } from './camera'

const STAGE = { width: 1200, height: 700 }
const FRAME = 1 / 60

describe('fly (SITE-65: no detour through the middle of the bakery)', () => {
  const building = planBuilding(4)

  it.each(['cafe', 'dock', 'oven'] as const)('heads straight for the %s from the first frame, zooming as it pans', (room) => {
    const target = { x: building.rooms[room].x + ROOM_WIDTH / 2, y: building.rooms[room].y + FLOOR / 2 }
    const start = buildingView(building, STAGE)
    const goal = closeUp(building, target, STAGE)
    const camera: View = { ...start }
    const trip = startFlight(camera, goal, target)
    // The point of the drawing at the spot on screen where the target ends up.
    const aim = ({ x, y, scale }: View) => ({ x: x + (target.x - goal.x) * goal.scale / scale, y: y + (target.y - goal.y) * goal.scale / scale })
    const first = aim(start)
    const along = { x: target.x - first.x, y: target.y - first.y }
    const length = Math.hypot(along.x, along.y)
    let [lastDistance, lastScale, frames] = [length, camera.scale, 0]
    while (fly(camera, trip, goal, target, FRAME)) {
      frames += 1
      const now = aim(camera)
      const distance = Math.hypot(target.x - now.x, target.y - now.y)
      const offPath = Math.abs(along.x * (now.y - first.y) - along.y * (now.x - first.x)) / length
      expect(distance, `frame ${frames}`).toBeLessThan(lastDistance)
      // Staying on the straight line means it only crosses the middle of the building if that lies on the way.
      expect(offPath, `frame ${frames}`).toBeLessThan(0.01)
      expect(camera.scale, `frame ${frames}`).toBeGreaterThan(lastScale)
      lastDistance = distance
      lastScale = camera.scale
    }
    expect(camera).toEqual(goal)
    expect(frames).toBeGreaterThan(30)
  })
})
