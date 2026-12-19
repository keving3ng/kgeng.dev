import type { Point } from '../living/outline'

const ROOMS = ['founder', 'press', 'gym', 'leon', 'lunch', 'pong', 'cafe', 'orders', 'bakeA', 'bakeB', 'oven', 'dock'] as const
const ROOF_SPOTS = ['court', 'garden'] as const

export type IndoorRoomId = (typeof ROOMS)[number]
export type RoofSpotId = (typeof ROOF_SPOTS)[number]
export type RoomId = IndoorRoomId | RoofSpotId

export const INDOOR_ROOMS: readonly IndoorRoomId[] = ROOMS
export const ROOM_IDS: readonly RoomId[] = [...ROOMS, ...ROOF_SPOTS]

export const ROOM_WIDTH = 300
export const ROOM_HEIGHT = 170
export const FLOOR = 154
export const ROOMS_TOP = 196
export const TOWER_WIDTH = 64
export const PARAPET = 26
const GAP = 10
const STOREY = ROOM_HEIGHT + GAP
const PAVEMENT = 14
const BASEMENT_DROP = 30
const BELOW_BASEMENT = 24
const TOWER_LEFT = GAP * 3
const FIRST_ROOM_X = TOWER_LEFT + TOWER_WIDTH + GAP
const SLOT = ROOM_WIDTH + GAP

type Row = readonly (readonly IndoorRoomId[])[]

interface RoofSpot {
  id: RoofSpotId
  row: number
  x: number
}

interface Plan {
  rows: readonly Row[]
  basement: Row
  roofSpots: readonly RoofSpot[]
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

export interface Storey {
  top: number
  left: number
  right: number
}

export interface Building {
  columns: 2 | 4
  width: number
  height: number
  ground: number
  shaft: number
  rooms: Record<RoomId, Point>
  storeys: Storey[]
  floorLevels: number[]
  tower: { top: number; bottom: number }
  gable: Storey | null
}

const rowTop = (row: number): number => ROOMS_TOP + row * STOREY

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

export function roomAt(building: Building, point: Point): RoomId | null {
  const room = ROOM_IDS.find((id) => !isRoofSpot(id) && isInside(building, id, point))
  return room ?? ROOF_SPOTS.find((id) => isInside(building, id, point)) ?? null
}
