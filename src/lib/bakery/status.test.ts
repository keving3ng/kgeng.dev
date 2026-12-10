import { describe, expect, it } from 'vitest'
import type { BullpenSnapshot } from '../../types/bullpen'
import type { BakeryNews } from './live'
import { describeDrawn, describeReal, describeRoom, type Whereabouts } from './status'

const at = (id: Whereabouts['id'], place: Whereabouts['place'], more: Partial<Whereabouts> = {}): Whereabouts =>
  ({ id, state: 'busy', activity: 'nap', place, headingTo: place, driving: false, ...more })
const news = (open: boolean, working: Whereabouts['id'][] = []): BakeryNews => ({ open, working: new Set(working), shipped: [] })
const chief = (state: 'idle' | 'working'): BullpenSnapshot => ({
  version: 1, generated_at: '', projects: [], totals: { shipped_24h: 0, runs_24h: 0, triaged_24h: 0 },
  agents: [{ id: 'leon', role: 'chief_of_staff', state, project: null, since: '' }],
})

describe('bakery card status (SITE-64)', () => {
  it.each([
    [[at('leon', 'gym'), at('vivoot', 'gym'), at('keg', 'dock')], 'in here now: leon and vivoot.'],
    [[at('keg', 'gym', { state: 'away' }), at('leon', null)], 'in here now: nobody.'],
  ])('says who is in a room', (crew, line) => {
    expect(describeRoom('gym', crew)).toBe(line)
  })

  it.each([
    [at('vivi', 'lunch'), 'napping in the lunchroom.'],
    [at('vivi', 'lunch', { state: 'walking', headingTo: 'cafe' }), 'walking to the cafe.'],
    [at('vivi', null, { state: 'walking' }), 'taking the lift.'],
    [at('keg', null, { state: 'away', driving: true }), 'out driving the truck.'],
    [at('keg', null, { state: 'away' }), 'gone home for the night.'],
  ])('says what somebody is doing in the drawing', (person, line) => {
    expect(describeDrawn(person)).toBe(line)
  })

  it.each([
    ['vivoot', news(true, ['vivoot']), null, 'working right now.'],
    ['vivoot', news(true), null, 'idle.'],
    ['vivoot', news(false), null, 'offline. the real office hasn’t checked in.'],
    ['leon', news(true), chief('working'), 'working right now.'],
    ['leon', news(true), chief('idle'), 'idle.'],
    ['kevin', news(true), null, null],
  ] as const)('says what the real agent behind %s is doing', (id, feed, snapshot, line) => {
    expect(describeReal(id, feed, snapshot)).toBe(line)
  })
})
