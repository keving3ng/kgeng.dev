/** The public shape of the world: what GET /api/output-world returns and the page draws. */
import { PUBLIC_PROJECT_NAMES } from '../outputCity/publicNames'
import { streaksOf, type Streaks } from './stats'
import type { PlacedTile } from './layout'

export interface PublicTile extends PlacedTile {
  /** Placement order. Never reused or changed. */
  id: number
  /**
   * Public one-line summary of the change. Not served yet: the Bullpen feed has to send titles it marks
   * public first (SITE-67 follow-up). The project panel shows it when present.
   */
  title?: string | null
}

export interface PublicWorld {
  tiles: PublicTile[]
  totals: {
    changes: number
    /** Days with at least one change. */
    days: number
  }
  streaks: Streaks
  /** ISO time of the last feed that changed the map; null for a map that was only seeded. */
  updated: string | null
}

/** Projects that are not (or no longer) approved are shown as the unnamed bucket. */
function publicProject(project: string | null): string | null {
  return project !== null && PUBLIC_PROJECT_NAMES.has(project) ? project : null
}

export function toPublicWorld(stored: readonly PublicTile[], today: string, updated: string | null): PublicWorld {
  const tiles = [...stored]
    .sort((a, b) => a.id - b.id)
    .map((tile) => ({ id: tile.id, project: publicProject(tile.project), day: tile.day, q: tile.q, r: tile.r }))
  const days = tiles.map((tile) => tile.day)
  return {
    tiles,
    totals: { changes: tiles.length, days: new Set(days).size },
    streaks: streaksOf(days, today),
    updated,
  }
}
