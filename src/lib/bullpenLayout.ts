import type { BullpenAgent, BullpenSnapshot } from '../types/bullpen'

/** Bullpen pushes every 30 min; a snapshot generated longer ago than this is shown as stale. */
export const STALE_AFTER_MS = 90 * 60_000

export function isStale(snapshot: BullpenSnapshot, now: number): boolean {
  return now - Date.parse(snapshot.generated_at) > STALE_AFTER_MS
}

/** Desk order for the /bullpen map: leon, then tess, then coordinators by number. Bullpen sends no layout. */
function deskRank(id: string): number {
  if (id === 'leon') return 0
  if (id === 'tess') return 1
  const coordinator = /^coord-(\d+)$/.exec(id)
  return coordinator ? 2 + Number(coordinator[1]) : Number.MAX_SAFE_INTEGER
}

export function orderDesks(agents: BullpenAgent[]): BullpenAgent[] {
  return [...agents].sort((a, b) => deskRank(a.id) - deskRank(b.id))
}

/** Short relative age, e.g. `just now`, `12m ago`, `3h ago`, `2d ago`. */
export function formatAge(iso: string, now: number): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}
