import type { BullpenSnapshot } from '../../types/bullpen'
import { isStale } from '../bullpenLayout'
import { PROJECT_BAKERS, type CharacterId } from './cast'

export interface BakeryNews {
  open: boolean
  working: ReadonlySet<CharacterId>
  shipped: CharacterId[]
}

const SNAPSHOT_EVERY_MS = 30 * 60_000

const bakersOf = (projectKeys: (string | null)[]): CharacterId[] => [
  ...new Set(projectKeys.flatMap((key) => PROJECT_BAKERS.get(key ?? '') ?? [])),
]

export function readNews(snapshot: BullpenSnapshot | null, previous: BullpenSnapshot | null, now: number): BakeryNews {
  if (!snapshot || isStale(snapshot, now)) return { open: false, working: new Set(), shipped: [] }
  const since = previous ? Date.parse(previous.generated_at) : Date.parse(snapshot.generated_at) - SNAPSHOT_EVERY_MS
  const busyAgents = snapshot.agents.filter(({ state }) => state === 'working').map(({ project }) => project)
  const running = snapshot.projects.filter((project) => project.running).map(({ key }) => key)
  const shipped = snapshot.projects.filter(({ last_shipped_at }) => last_shipped_at !== null && Date.parse(last_shipped_at) > since)
  return { open: true, working: new Set(bakersOf([...busyAgents, ...running])), shipped: bakersOf(shipped.map(({ key }) => key)) }
}
