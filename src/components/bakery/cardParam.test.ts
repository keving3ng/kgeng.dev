import { describe, expect, it } from 'vitest'
import { cardFromParam, cardToParam, neighbour } from './cardParam'
import { CHARACTER_IDS } from '../../lib/bakery/cast'

describe('bakery card in the address', () => {
  it.each([{ kind: 'staff' as const }, { kind: 'person' as const, id: CHARACTER_IDS[0] }, { kind: 'room' as const, id: 'oven' as const }])('reads back %o', (card) => {
    expect(cardFromParam(cardToParam(card))).toEqual(card)
  })

  it.each([null, '', 'person:kwant', 'room:attic', 'person'])('shows no card for %s', (param) => {
    expect(cardFromParam(param)).toBeNull()
  })

  it('goes round the staff in both directions', () => {
    const last = CHARACTER_IDS[CHARACTER_IDS.length - 1]
    expect(neighbour(CHARACTER_IDS, last, 1)).toBe(CHARACTER_IDS[0])
    expect(neighbour(CHARACTER_IDS, CHARACTER_IDS[0], -1)).toBe(last)
  })
})
