import type { BullpenSnapshot } from '../../types/bullpen'
import type { RoomId } from './building'
import { CAST, PROJECT_BAKERS, type CharacterId } from './cast'
import type { BakeryNews } from './live'
import type { Person } from './person'
import type { Activity } from './stations'

/** Where somebody is in the drawing right now. `place` is where they really are, null between rooms or in the lift. */
export interface Whereabouts {
  id: CharacterId
  state: Person['state']
  activity: Activity
  place: RoomId | null
  /** Where a walker is going. */
  headingTo: RoomId | null
  /** Out in the truck. */
  driving: boolean
}

const PLACES: Record<RoomId, string> = {
  founder: 'the founder’s office', press: 'the publishing house', gym: 'the gym', leon: 'leon’s office', lunch: 'the lunchroom',
  pong: 'the ping pong room', cafe: 'the cafe', orders: 'orders', bakeA: 'the bakery', bakeB: 'the bakery', oven: 'the oven room',
  dock: 'the dock', court: 'the court', garden: 'the roof garden',
}

const DOING: Record<Activity, string> = {
  stand: 'standing around', talk: 'chatting', type: 'typing', read: 'reading', run: 'on the treadmill', lift: 'lifting weights',
  eat: 'having a snack', play: 'playing a game', knead: 'kneading dough', throw: 'shooting paper balls', nap: 'napping',
  selfie: 'taking a selfie', dizzy: 'seeing stars',
}

const BAKERS = new Set(PROJECT_BAKERS.values())

function listNames(ids: CharacterId[]): string {
  const names = ids.map((id) => CAST[id].name)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join()
}

/** Who is in a room right now, or nobody. */
export function describeRoom(room: RoomId, crew: Whereabouts[]): string {
  const inside = crew.filter(({ state, place }) => state !== 'away' && place === room).map(({ id }) => id)
  return inside.length > 0 ? `in here now: ${listNames(inside)}.` : 'in here now: nobody.'
}

/** What somebody is up to in the drawing. */
export function describeDrawn({ state, activity, place, headingTo, driving }: Whereabouts): string {
  if (driving) return 'out driving the truck.'
  if (state === 'away') return 'gone home for the night.'
  if (state === 'held') return 'being carried around by you.'
  if (state === 'falling') return 'falling!'
  if (state === 'walking') return place === null ? 'taking the lift.' : `walking to ${PLACES[headingTo ?? place]}.`
  return place === null ? `${DOING[activity]}.` : `${DOING[activity]} in ${PLACES[place]}.`
}

/** What the real agent behind somebody is doing, from the Bullpen feed. Null for anybody without one. */
export function describeReal(id: CharacterId, news: BakeryNews | null, snapshot: BullpenSnapshot | null): string | null {
  if (id !== 'leon' && !BAKERS.has(id)) return null
  if (!news) return 'checking…'
  if (!news.open) return 'offline. the real office hasn’t checked in.'
  const isWorking = id === 'leon'
    ? (snapshot?.agents ?? []).some(({ role, state }) => role === 'chief_of_staff' && state === 'working')
    : news.working.has(id)
  return isWorking ? 'working right now.' : 'idle.'
}
