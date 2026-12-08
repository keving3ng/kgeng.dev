import type { RoomId } from './building'
import type { Good } from './goods'

/** Spots where somebody can do something. */

export type Activity =
  | 'stand' | 'talk' | 'type' | 'read' | 'run' | 'lift' | 'eat' | 'play' | 'knead' | 'throw' | 'nap' | 'selfie' | 'dizzy'

export type StationKind =
  | 'hoops' | 'desk' | 'type' | 'read' | 'tread' | 'lift' | 'cooler' | 'eat' | 'pong' | 'court' | 'garden' | 'pour' | 'cafe' | 'order' | 'bench' | 'dock'

export interface Station {
  kind: StationKind
  room: RoomId
  /** From the left of the room. */
  x: number
  activity: Activity
  facing: 1 | -1
  item: Good | null
  seconds: [min: number, max: number]
}

const station = (kind: StationKind, room: RoomId, x: number, activity: Activity, facing: 1 | -1 = 1, item: Good | null = null, seconds: [number, number] = [12, 20]): Station =>
  ({ kind, room, x, activity, facing, item, seconds })

export const STATIONS: Station[] = [
  station('hoops', 'leon', 84, 'throw'),
  station('desk', 'founder', 150, 'type', 1, null, [18, 30]),
  station('type', 'press', 78, 'type'),
  station('read', 'press', 246, 'read', -1, 'book'),
  station('tread', 'gym', 88, 'run'),
  station('lift', 'gym', 222, 'lift'),
  station('cooler', 'lunch', 196, 'talk'),
  station('cooler', 'lunch', 264, 'talk', -1),
  station('eat', 'lunch', 48, 'eat', 1, 'mug'),
  station('eat', 'lunch', 122, 'eat', -1, 'mug'),
  station('pong', 'pong', 44, 'play', 1, null, [22, 34]),
  station('pong', 'pong', 256, 'play', -1, null, [22, 34]),
  station('court', 'court', 64, 'play', 1, null, [22, 34]),
  station('court', 'court', 236, 'play', -1, null, [22, 34]),
  station('garden', 'garden', 96, 'talk'),
  station('garden', 'garden', 190, 'talk', -1),
  station('pour', 'cafe', 78, 'talk'),
  station('cafe', 'cafe', 196, 'eat', 1, 'mug'),
  station('cafe', 'cafe', 262, 'eat', -1, 'mug'),
  station('order', 'orders', 196, 'talk', 1, 'ticket'),
  station('bench', 'bakeA', 88, 'knead'),
  station('bench', 'bakeA', 212, 'knead', -1),
  station('bench', 'bakeB', 88, 'knead'),
  station('bench', 'bakeB', 212, 'knead', -1),
  station('dock', 'dock', 56, 'talk', 1, 'board'),
]
