import { findProject } from '../config/projects'
import type { BullpenSnapshot } from '../types/bullpen'
import { formatAge } from './bullpenLayout'

export interface ShippedProject {
  slug: string
  name: string
  age: string
}

/** Projects that shipped most recently, newest first. Only ones with their own page: the rest is plumbing. */
export function recentlyShipped(snapshot: BullpenSnapshot, count: number, now: number): ShippedProject[] {
  return snapshot.projects
    .flatMap(({ key, last_shipped_at }) => {
      const project = findProject(key)
      return project && last_shipped_at ? [{ slug: project.slug, name: project.name, at: last_shipped_at }] : []
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, count)
    .map(({ slug, name, at }) => ({ slug, name, age: formatAge(at, now) }))
}
