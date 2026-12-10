import type { Point } from '../living/outline'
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

/** A trip from one picture to another, holding on to one point of the drawing the whole way. */
export interface Flight {
  /** Where the held point sat on screen when the trip began. */
  fromX: number
  fromY: number
  fromScale: number
  seconds: number
  duration: number
}

const FLIGHT_MIN_SECONDS = 0.9
const FLIGHT_MAX_SECONDS = 1.6
/** Screen pixels the held point crosses per extra second. */
const FLIGHT_PIXELS_PER_SECOND = 1400

/** Starts a trip from `view` towards `goal`, holding on to the drawing's point `at` (say the person clicked). */
export function startFlight(view: View, goal: View, at: Point): Flight {
  const [fromX, fromY] = [(at.x - view.x) * view.scale, (at.y - view.y) * view.scale]
  const [toX, toY] = [(at.x - goal.x) * goal.scale, (at.y - goal.y) * goal.scale]
  const zoom = Math.abs(Math.log(goal.scale / view.scale))
  const duration = FLIGHT_MIN_SECONDS + zoom * 0.3 + Math.hypot(toX - fromX, toY - fromY) / FLIGHT_PIXELS_PER_SECOND
  return { fromX, fromY, fromScale: view.scale, seconds: 0, duration: Math.min(duration, FLIGHT_MAX_SECONDS) }
}

const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * Moves `view` along `flight`. `at` slides in a straight line across the screen to where `goal` shows it,
 * while the zoom changes at an even pace, so the camera heads straight for `at` from the first frame,
 * panning and zooming together. `at` and `goal` may move during the trip (a person walking): the camera keeps up.
 * Returns false once it is there.
 */
export function fly(view: View, flight: Flight, goal: View, at: Point, seconds: number): boolean {
  flight.seconds += seconds
  const t = Math.min(1, flight.seconds / flight.duration)
  if (t >= 1) {
    Object.assign(view, goal)
    return false
  }
  const p = easeInOut(t)
  const [toX, toY] = [(at.x - goal.x) * goal.scale, (at.y - goal.y) * goal.scale]
  const scale = flight.fromScale * (goal.scale / flight.fromScale) ** p
  const screenX = flight.fromX + (toX - flight.fromX) * p
  const screenY = flight.fromY + (toY - flight.fromY) * p
  Object.assign(view, { scale, x: at.x - screenX / scale, y: at.y - screenY / scale })
  return true
}

const LONG_HOUSE = planBuilding(4)
const TALL_HOUSE = planBuilding(2)

/** The long house on a stage where it shows bigger than the tall one, the tall house everywhere else. */
export function columnsFor(size: StageSize): 2 | 4 {
  return buildingView(LONG_HOUSE, size).scale > buildingView(TALL_HOUSE, size).scale ? 4 : 2
}
