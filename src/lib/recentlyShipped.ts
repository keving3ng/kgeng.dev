import { findProject } from '../config/projects'
import type { BullpenSnapshot } from '../types/bullpen'
import { formatAge } from './bullpenLayout'

export interface ShippedProject {
  key: string
  /** The project's own page, when it has one; otherwise the name shows unlinked. */
  slug?: string
  name: string
  age: string
}

/**
 * Projects that shipped most recently, newest first: every Bullpen project, so the list
 * agrees with "shipped in the last 24 hours" (same snapshot). Releases made outside Bullpen
 * are not in the snapshot and so count in neither line.
 */
export function recentlyShipped(snapshot: BullpenSnapshot, count: number, now: number): ShippedProject[] {
  return snapshot.projects
    .flatMap(({ key, last_shipped_at }) => (last_shipped_at ? [{ key, at: last_shipped_at }] : []))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, count)
    .map(({ key, at }) => {
      const project = findProject(key)
      const age = formatAge(at, now)
      return project ? { key, slug: project.slug, name: project.name, age } : { key, name: key, age }
    })
}
