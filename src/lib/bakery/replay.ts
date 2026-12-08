import { PROJECT_BAKERS, type CharacterId } from './cast'

/** Turns the ship log into a short show: each replay is worked out in the browser, so a new window is one line here. */
export const REPLAY_WINDOWS = [
  { id: 'day', label: 'yesterday', days: 1 },
  { id: 'days', label: 'last 3 days', days: 3 },
  { id: 'week', label: 'last week', days: 7 },
  { id: 'month', label: 'last month', days: 30 },
  { id: 'quarter', label: 'last 3 months', days: 91 },
  { id: 'all', label: 'all time', days: Infinity },
] as const

export type ReplayId = (typeof REPLAY_WINDOWS)[number]['id']

/** Changes shipped by one project on one day. Counts only: never ticket or commit text. */
export type ShipLogEntry = [day: string, projectKey: string, count: number]

export interface ReplayBeat {
  /** Seconds from the start. */
  at: number
  firstDay: string
  lastDay: string
  /** Busiest baker first. */
  bakers: { id: CharacterId; count: number }[]
  /** Changes shipped so far, this beat included. */
  total: number
}

export interface Replay {
  firstDay: string
  lastDay: string
  seconds: number
  total: number
  beats: ReplayBeat[]
}

/** More ships than this are merged into batches, so long replays stay short. */
export const MAX_BEATS = 24
const LEAD_IN_SECONDS = 4
const SECONDS_PER_BEAT = 1.5
const OUTRO_SECONDS = 4
const DAY_MS = 86_400_000

interface Ship {
  day: string
  baker: CharacterId
}

export const daysBefore = (day: string, days: number): string => new Date(Date.parse(day) - days * DAY_MS).toISOString().slice(0, 10)

/** Takes turns between projects that shipped on the same day. */
function shipsOn(day: string, entries: ShipLogEntry[]): Ship[] {
  const most = Math.max(...entries.map(([, , count]) => count))
  return Array.from({ length: most }, (_, turn) =>
    entries.flatMap(([, project, count]): Ship[] => {
      const baker = PROJECT_BAKERS.get(project)
      return baker && count > turn ? [{ day, baker }] : []
    }),
  ).flat()
}

function countBakers(ships: Ship[]): ReplayBeat['bakers'] {
  const counts = new Map<CharacterId, number>()
  ships.forEach(({ baker }) => counts.set(baker, (counts.get(baker) ?? 0) + 1))
  return [...counts].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count)
}

/** The last `days` days of the log, ending on `lastDay`. */
export function planReplay(log: ShipLogEntry[], days: number, lastDay: string): Replay {
  const start = Number.isFinite(days) ? daysBefore(lastDay, days - 1) : ''
  const entries = log.filter(([day]) => day >= start && day <= lastDay)
  const shipDays = [...new Set(entries.map(([day]) => day))].sort()
  const ships = shipDays.flatMap((day) => shipsOn(day, entries.filter((entry) => entry[0] === day)))
  const count = Math.min(MAX_BEATS, ships.length)
  const beats = Array.from({ length: count }, (_, i): ReplayBeat => {
    const [from, to] = [Math.floor((i * ships.length) / count), Math.floor(((i + 1) * ships.length) / count)]
    const batch = ships.slice(from, to)
    return { at: LEAD_IN_SECONDS + i * SECONDS_PER_BEAT, firstDay: batch[0].day, lastDay: batch[batch.length - 1].day, bakers: countBakers(batch), total: to }
  })
  return {
    firstDay: start || shipDays[0] || lastDay,
    lastDay,
    seconds: LEAD_IN_SECONDS + count * SECONDS_PER_BEAT + OUTRO_SECONDS,
    total: ships.length,
    beats,
  }
}
