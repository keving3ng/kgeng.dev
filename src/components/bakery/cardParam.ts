import { roomCards } from '../../config/bakeryRooms'
import type { RoomId } from '../../lib/bakery/building'
import { CHARACTER_IDS, type CharacterId } from '../../lib/bakery/cast'
import type { CardContent } from './BakeryCard'

/** The open card lives in the address (`/bakery?card=person:overpour`), so Back from a linked page comes back to it. */
export const CARD_PARAM = 'card'

const isCharacter = (id: string): id is CharacterId => (CHARACTER_IDS as string[]).includes(id)
const isRoom = (id: string): id is RoomId => Object.hasOwnProperty.call(roomCards, id)

export function cardToParam(card: CardContent): string {
  return card.kind === 'staff' ? 'staff' : `${card.kind}:${card.id}`
}

/** Null for anything that is not a card, so a mistyped address just shows the bakery. */
export function cardFromParam(param: string | null): CardContent | null {
  if (param === 'staff') return { kind: 'staff' }
  const [kind, id = ''] = (param ?? '').split(':')
  if (kind === 'person' && isCharacter(id)) return { kind, id }
  if (kind === 'room' && isRoom(id)) return { kind, id }
  return null
}

/** The next or previous person, going round. */
export function neighbour(id: CharacterId, step: 1 | -1): CharacterId {
  const index = CHARACTER_IDS.indexOf(id)
  return CHARACTER_IDS[(index + step + CHARACTER_IDS.length) % CHARACTER_IDS.length]
}
