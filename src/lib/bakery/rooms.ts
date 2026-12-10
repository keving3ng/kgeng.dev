import type { RoomId } from './building'

/** What each room is called where people can read it: on its sign in the drawing, and under the homepage window. */
export const ROOM_NAMES: Partial<Record<RoomId, string>> = {
  founder: 'founder’s office', press: 'publishing house', gym: 'gym', leon: 'leon’s office', lunch: 'lunchroom', pong: 'ping pong',
  cafe: 'cafe', orders: 'orders', bakeA: 'bakery', oven: 'jonas, the oven', dock: 'deliveries',
}

/** The line under the homepage window, naming the room it shows. A plain line when that room has no name. */
export function windowLabel(room: RoomId | null): string {
  const name = room ? ROOM_NAMES[room] : undefined
  return name ? `my ai agents at work, in ${name}` : 'my ai agents at work'
}
