import { planBuilding, ROOM_HEIGHT, ROOM_WIDTH, type Building, type RoomId } from './building'

export interface View {
  /** Top left corner of what the camera sees. */
  x: number
  y: number
  scale: number
}

export interface StageSize {
  width: number
  height: number
}

const GLIDE = 7
const MARGIN = 7
const CLOSE_UP = 2.2

/** One room filling the stage. */
export function roomView({ rooms }: Building, room: RoomId, { width, height }: StageSize): View {
  const scale = Math.max(width / ROOM_WIDTH, height / ROOM_HEIGHT)
  const { x, y } = rooms[room]
  return { scale, x: x + ROOM_WIDTH / 2 - width / scale / 2, y: y + ROOM_HEIGHT - height / scale }
}

/** The whole building, standing on the bottom of the stage. */
export function buildingView(building: Building, { width, height }: StageSize): View {
  const scale = Math.min(width / (building.width + MARGIN * 2), height / building.height)
  return { scale, x: building.width / 2 - width / scale / 2, y: building.height - height / scale }
}

/** Closer to something, in the middle of `size`. */
export function closeUp(building: Building, at: { x: number; y: number }, size: StageSize): View {
  const scale = Math.min(CLOSE_UP, size.width / ROOM_WIDTH, size.height / ROOM_HEIGHT)
  const fitted = Math.max(scale, buildingView(building, size).scale)
  return { scale: fitted, x: at.x - size.width / fitted / 2, y: at.y - size.height / fitted / 2 }
}

/** Glides towards `goal`. Returns false once it is there. */
export function glide(view: View, goal: View, seconds: number): boolean {
  const ease = 1 - Math.exp(-seconds * GLIDE)
  view.scale += (goal.scale - view.scale) * ease
  view.x += (goal.x - view.x) * ease
  view.y += (goal.y - view.y) * ease
  const distance = Math.abs(goal.scale - view.scale) + (Math.abs(goal.x - view.x) + Math.abs(goal.y - view.y)) * 0.01
  if (distance > 0.002) return true
  Object.assign(view, goal)
  return false
}

const LONG_HOUSE = planBuilding(4)
const TALL_HOUSE = planBuilding(2)

/** The long house on a stage where it shows bigger than the tall one, the tall house everywhere else. */
export function columnsFor(size: StageSize): 2 | 4 {
  return buildingView(LONG_HOUSE, size).scale > buildingView(TALL_HOUSE, size).scale ? 4 : 2
}
