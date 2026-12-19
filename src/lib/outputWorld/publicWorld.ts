import { PUBLIC_PROJECT_NAMES } from '../outputCity/publicNames'
import { streaksOf, type Streaks } from './stats'
import type { PlacedTile } from './layout'

export interface PublicTile extends PlacedTile {
  id: number
  title?: string | null
}

export interface PublicWorld {
  tiles: PublicTile[]
  totals: {
    changes: number
    days: number
  }
  streaks: Streaks
  updated: string | null
}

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
