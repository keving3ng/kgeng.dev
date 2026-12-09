import type { BullpenSnapshot } from '../../types/bullpen'
import { isStale } from '../bullpenLayout'
import { PROJECT_BAKERS, type CharacterId } from './cast'

/** What the real feed says about the bakery. */
export interface BakeryNews {
  /** False when the feed is missing or too old: the bakery is closed for the night. */
  open: boolean
  working: ReadonlySet<CharacterId>
  /** Bakers whose project just shipped. */
  shipped: CharacterId[]
}

/** Bullpen sends a snapshot this often, so on a first visit anything shipped since the one before counts as new. */
const SNAPSHOT_EVERY_MS = 30 * 60_000

const bakersOf = (projectKeys: (string | null)[]): CharacterId[] => [
  ...new Set(projectKeys.flatMap((key) => PROJECT_BAKERS.get(key ?? '') ?? [])),
]

/** `previous` is the snapshot shown before this one, if there was one. */
export function readNews(snapshot: BullpenSnapshot | null, previous: BullpenSnapshot | null, now: number): BakeryNews {
  if (!snapshot || isStale(snapshot, now)) return { open: false, working: new Set(), shipped: [] }
  const since = previous ? Date.parse(previous.generated_at) : Date.parse(snapshot.generated_at) - SNAPSHOT_EVERY_MS
  const busyAgents = snapshot.agents.filter(({ state }) => state === 'working').map(({ project }) => project)
  const running = snapshot.projects.filter((project) => project.running).map(({ key }) => key)
  const shipped = snapshot.projects.filter(({ last_shipped_at }) => last_shipped_at !== null && Date.parse(last_shipped_at) > since)
  return { open: true, working: new Set(bakersOf([...busyAgents, ...running])), shipped: bakersOf(shipped.map(({ key }) => key)) }
}
