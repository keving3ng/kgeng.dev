import type { Point } from '../living/outline'

/**
 * Where everything in the bakery stands.
 *
 * The house is built floor by floor rather than as a grid. On wide screens an order walks the street
 * floor left to right (cafe, orders, the bakery hall), goes down to the oven in the basement and comes
 * back up to the dock. Phones get a tall house with the same floors stacked top to bottom.
 * A lift on the left joins every floor, from the attic down to the basement.
 */

const ROOMS = ['founder', 'press', 'gym', 'leon', 'lunch', 'pong', 'cafe', 'orders', 'bakeA', 'bakeB', 'oven', 'dock'] as const
const ROOF_SPOTS = ['court', 'garden'] as const

export type IndoorRoomId = (typeof ROOMS)[number]
export type RoofSpotId = (typeof ROOF_SPOTS)[number]
export type RoomId = IndoorRoomId | RoofSpotId

export const INDOOR_ROOMS: readonly IndoorRoomId[] = ROOMS
export const ROOM_IDS: readonly RoomId[] = [...ROOMS, ...ROOF_SPOTS]

export const ROOM_WIDTH = 300
export const ROOM_HEIGHT = 170
/** Where people stand, measured from the top of a room. */
export const FLOOR = 154
/** Where the top row of the house starts. */
export const ROOMS_TOP = 196
/** Width of the lift shaft on the left. */
export const TOWER_WIDTH = 64
/** How far a roof's parapet sits above the rooms under it. */
export const PARAPET = 26
const GAP = 10
const STOREY = ROOM_HEIGHT + GAP
const PAVEMENT = 14
const BASEMENT_DROP = 30
const BELOW_BASEMENT = 24
const TOWER_LEFT = GAP * 3
const FIRST_ROOM_X = TOWER_LEFT + TOWER_WIDTH + GAP
const SLOT = ROOM_WIDTH + GAP

/**
 * Rooms in one group touch, so they read as one wide room. Groups are split by a wall.
 * An empty group leaves a room's width empty.
 */
type Row = readonly (readonly IndoorRoomId[])[]

interface RoofSpot {
  id: RoofSpotId
  /** The row whose floor level people stand at up there. */
  row: number
  /** How far from the first room the spot starts. */
  x: number
}

interface Plan {
  /** Rows above the street, top first. The last one is the street floor. */
  rows: readonly Row[]
  /** Under the street. */
  basement: Row
  roofSpots: readonly RoofSpot[]
  /** The attic gets a pointed roof on wide screens. */
  hasGable: boolean
}

const PLANS: Record<2 | 4, Plan> = {
  4: {
    rows: [
      [['founder']],
      [['leon', 'press'], ['lunch'], ['gym']],
      [['cafe'], ['orders'], ['bakeA', 'bakeB'], ['dock']],
    ],
    basement: [['pong'], [], ['oven']],
    roofSpots: [
      { id: 'court', row: 0, x: SLOT },
      { id: 'garden', row: 1, x: 4 * SLOT - GAP },
    ],
    hasGable: true,
  },
  2: {
    rows: [
      [],
      [['founder']],
      [['leon', 'press']],
      [['lunch'], ['gym']],
      [['cafe'], ['orders']],
      [['bakeA', 'bakeB']],
      [['oven'], ['dock']],
    ],
    basement: [['pong']],
    roofSpots: [
      { id: 'court', row: 0, x: 0 },
      { id: 'garden', row: 1, x: SLOT },
    ],
    hasGable: false,
  },
}

/** One floor of the house, for drawing its walls. */
export interface Storey {
  top: number
  left: number
  right: number
}

export interface Building {
  columns: 2 | 4
  width: number
  height: number
  /** Height of the pavement outside. */
  ground: number
  /** Middle of the lift shaft, where people go between floors. */
  shaft: number
  /** Top left corner of every room. */
  rooms: Record<RoomId, Point>
  /** Every floor with rooms on it, top first. The basement is last. */
  storeys: Storey[]
  /** Where people stand on each floor, top first. */
  floorLevels: number[]
  /** The lift shaft's top and bottom. */
  tower: { top: number; bottom: number }
  /** The pointed roof over the attic, if there is one. */
  gable: Storey | null
}

const rowTop = (row: number): number => ROOMS_TOP + row * STOREY

/** Lays a row out from the left, returning where its last room ends. */
function lineUp(row: Row, top: number, rooms: Partial<Record<RoomId, Point>>): number {
  let x = FIRST_ROOM_X
  let right = FIRST_ROOM_X
  row.forEach((group) => {
    if (group.length === 0) {
      x += SLOT
      return
    }
    group.forEach((id) => {
      rooms[id] = { x, y: top }
      x += ROOM_WIDTH
    })
    right = x
    x += GAP
  })
  return right
}

function isComplete(rooms: Partial<Record<RoomId, Point>>): rooms is Record<RoomId, Point> {
  return ROOM_IDS.every((id) => rooms[id] !== undefined)
}

/** Phones get a tall house, wide screens a long one. */
export function planBuilding(columns: 2 | 4): Building {
  const plan = PLANS[columns]
  const rooms: Partial<Record<RoomId, Point>> = {}
  const storeys: Storey[] = []
  plan.rows.forEach((row, index) => {
    if (row.length === 0) return
    const top = rowTop(index)
    storeys.push({ top, left: FIRST_ROOM_X, right: lineUp(row, top, rooms) })
  })
  const streetTop = rowTop(plan.rows.length - 1)
  const ground = streetTop + STOREY + PAVEMENT
  const basementTop = ground + BASEMENT_DROP
  storeys.push({ top: basementTop, left: FIRST_ROOM_X, right: lineUp(plan.basement, basementTop, rooms) })
  plan.roofSpots.forEach(({ id, row, x }) => {
    rooms[id] = { x: FIRST_ROOM_X + x, y: rowTop(row) }
  })
  if (!isComplete(rooms)) throw new Error('every room needs a place in the bakery plan')
  const roofRights = plan.roofSpots.map(({ id }) => (rooms[id]?.x ?? 0) + ROOM_WIDTH)
  const right = Math.max(...storeys.map((storey) => storey.right), ...roofRights)
  const floorLevels = [...plan.rows.map((_, index) => rowTop(index) + FLOOR), basementTop + FLOOR]
  return {
    columns,
    width: right + GAP * 3,
    height: basementTop + ROOM_HEIGHT + BELOW_BASEMENT,
    ground,
    shaft: TOWER_LEFT + TOWER_WIDTH / 2,
    rooms,
    storeys,
    floorLevels,
    tower: { top: rowTop(0) - PARAPET, bottom: basementTop + ROOM_HEIGHT },
    gable: plan.hasGable ? storeys[0] : null,
  }
}

/** The highest roof over a point along the house, for things that stand on top, like the chimney. */
export function roofOver({ storeys }: Building, x: number): number {
  const over = storeys.filter(({ left, right }) => x >= left && x <= right)
  return Math.min(...over.map(({ top }) => top)) - PARAPET
}

const isRoofSpot = (id: RoomId): id is RoofSpotId => id === 'court' || id === 'garden'
const ROOF_REACH = 130

function isInside(building: Building, id: RoomId, { x, y }: Point): boolean {
  const { x: left, y: top } = building.rooms[id]
  const [above, below] = isRoofSpot(id) ? [FLOOR - ROOF_REACH, FLOOR + GAP] : [-GAP, ROOM_HEIGHT + GAP]
  return x >= left - GAP && x <= left + ROOM_WIDTH + GAP && y >= top + above && y <= top + below
}

/** The room a dropped person lands in, or null for outside. */
export function roomAt(building: Building, point: Point): RoomId | null {
  const room = ROOM_IDS.find((id) => !isRoofSpot(id) && isInside(building, id, point))
  return room ?? ROOF_SPOTS.find((id) => isInside(building, id, point)) ?? null
}
