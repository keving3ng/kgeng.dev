import type { Point } from '../living/outline'

/** Where everything in the bakery stands. */

const ROOMS = ['founder', 'press', 'gym', 'leon', 'lunch', 'pong', 'cafe', 'orders', 'bakeA', 'bakeB', 'oven', 'dock'] as const
const ROOF_SPOTS = ['court', 'garden'] as const
/**
 * Where each room goes, left to right and top to bottom. Orders sits right above the bakery in both,
 * so a ticket goes down to the bakers, then on to the oven and the dock.
 */
const ORDER_BY_COLUMNS: Record<2 | 4, readonly IndoorRoomId[]> = {
  2: ['founder', 'press', 'gym', 'leon', 'lunch', 'pong', 'orders', 'cafe', 'bakeA', 'bakeB', 'oven', 'dock'],
  4: ['founder', 'press', 'gym', 'leon', 'orders', 'pong', 'lunch', 'cafe', 'bakeA', 'bakeB', 'oven', 'dock'],
}

export type IndoorRoomId = (typeof ROOMS)[number]
export type RoomId = IndoorRoomId | (typeof ROOF_SPOTS)[number]

export const INDOOR_ROOMS: readonly IndoorRoomId[] = ROOMS
export const ROOM_IDS: readonly RoomId[] = [...ROOMS, ...ROOF_SPOTS]

export const ROOM_WIDTH = 300
export const ROOM_HEIGHT = 170
/** Where people stand, measured from the top of a room. */
export const FLOOR = 154
/** Where the top row of rooms starts. */
export const ROOMS_TOP = 196
/** The deck people stand on up on the roof. */
export const ROOF_DECK = ROOMS_TOP - 80
export const SHAFT_WIDTH = 50
const GAP = 10
const BELOW_ROOMS = 44
const PAVEMENT = 14

export interface Building {
  columns: 2 | 4
  width: number
  height: number
  /** Height of the pavement outside. */
  ground: number
  /** Middle of the lift shaft. */
  shaft: number
  /** Top left corner of every room. */
  rooms: Record<RoomId, Point>
}

/** Phones get a tall building with two columns of rooms, wide screens four. */
export function planBuilding(columns: 2 | 4): Building {
  const columnX = (column: number): number => GAP + column * (ROOM_WIDTH + GAP) + (column >= columns / 2 ? SHAFT_WIDTH : 0)
  const width = columns * (ROOM_WIDTH + GAP) + GAP + SHAFT_WIDTH
  const bottom = ROOMS_TOP + (ROOMS.length / columns) * (ROOM_HEIGHT + GAP)
  const shaft = columnX(columns / 2) - GAP / 2 - SHAFT_WIDTH / 2
  const roofSpot = (middle: number): Point => ({ x: middle - ROOM_WIDTH / 2, y: ROOF_DECK - FLOOR })
  const room = (id: IndoorRoomId): Point => {
    const index = ORDER_BY_COLUMNS[columns].indexOf(id)
    return { x: columnX(index % columns), y: ROOMS_TOP + Math.floor(index / columns) * (ROOM_HEIGHT + GAP) }
  }
  return {
    columns,
    width,
    height: bottom + BELOW_ROOMS,
    ground: bottom + PAVEMENT,
    shaft,
    rooms: {
      founder: room('founder'), press: room('press'), gym: room('gym'), leon: room('leon'),
      lunch: room('lunch'), pong: room('pong'), cafe: room('cafe'), orders: room('orders'),
      bakeA: room('bakeA'), bakeB: room('bakeB'), oven: room('oven'), dock: room('dock'),
      court: roofSpot((shaft - SHAFT_WIDTH / 2) / 2),
      garden: roofSpot((shaft + SHAFT_WIDTH / 2 + width) / 2),
    },
  }
}

const isOnRoof = (id: RoomId): boolean => id === 'court' || id === 'garden'

/** The room a dropped person lands in, or null for outside. */
export function roomAt(building: Building, { x, y }: Point): RoomId | null {
  if (y < ROOMS_TOP && x > 0 && x < building.width) return x < building.shaft ? 'court' : 'garden'
  const inside = (id: RoomId): boolean => {
    const { x: left, y: top } = building.rooms[id]
    return x >= left - GAP && x <= left + ROOM_WIDTH + GAP && y >= top - GAP && y <= top + ROOM_HEIGHT + GAP
  }
  return ROOM_IDS.find((id) => !isOnRoof(id) && inside(id)) ?? null
}
