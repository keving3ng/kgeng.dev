import { roomCards } from '../../config/bakeryRooms'
import type { RoomId } from '../../lib/bakery/building'
import { CHARACTER_IDS, type CharacterId } from '../../lib/bakery/cast'
import type { CardContent } from './BakeryCard'

export const CARD_PARAM = 'card'

const isCharacter = (id: string): id is CharacterId => (CHARACTER_IDS as string[]).includes(id)
const isRoom = (id: string): id is RoomId => Object.hasOwnProperty.call(roomCards, id)

export function cardToParam(card: CardContent): string {
  return card.kind === 'staff' ? 'staff' : `${card.kind}:${card.id}`
}

export function cardFromParam(param: string | null): CardContent | null {
  if (param === 'staff') return { kind: 'staff' }
  const [kind, id = ''] = (param ?? '').split(':')
  if (kind === 'person' && isCharacter(id)) return { kind, id }
  if (kind === 'room' && isRoom(id)) return { kind, id }
  return null
}

export function neighbour<T>(ids: readonly T[], id: T, step: 1 | -1): T {
  const index = ids.indexOf(id)
  return ids[(index + step + ids.length) % ids.length]
}
