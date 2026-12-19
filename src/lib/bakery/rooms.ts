import type { RoomId } from './building'

export const ROOM_NAMES: Partial<Record<RoomId, string>> = {
  founder: 'founder’s office', press: 'publishing house', gym: 'gym', leon: 'leon’s office', lunch: 'lunchroom', pong: 'ping pong',
  cafe: 'cafe', orders: 'orders', bakeA: 'bakery', oven: 'jonas, the oven', dock: 'deliveries',
}

export function windowLabel(room: RoomId | null): string {
  const name = room ? ROOM_NAMES[room] : undefined
  return name ? `my ai agents at work, in ${name}` : 'my ai agents at work'
}
