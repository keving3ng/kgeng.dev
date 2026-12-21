import type { PlacedTile } from '../../../src/lib/outputWorld/layout'
import type { PublicTile } from '../../../src/lib/outputWorld/publicWorld'

const META_ROW_ID = 1

interface TileRow {
  id: number
  project: string | null
  day: string
  q: number
  r: number
}

export async function loadTiles(db: D1Database): Promise<PublicTile[]> {
  const { results } = await db
    .prepare('SELECT id, project, day, q, r FROM output_world_tiles ORDER BY id')
    .all<TileRow>()
  return results.map((row) => ({ id: row.id, project: row.project, day: row.day, q: row.q, r: row.r }))
}

export async function loadUpdatedAt(db: D1Database): Promise<string | null> {
  const row = await db.prepare('SELECT updated_at FROM output_world_meta WHERE id = ?').bind(META_ROW_ID).first<{ updated_at: string }>()
  return row?.updated_at ?? null
}

export async function addTiles(db: D1Database, placedBefore: number, tiles: readonly PlacedTile[], receivedAt: string): Promise<void> {
  const abortIfMapChanged = db
    .prepare('INSERT INTO output_world_meta (id, updated_at) SELECT 0, ? WHERE (SELECT COUNT(*) FROM output_world_tiles) <> ?')
    .bind(receivedAt, placedBefore)
  const insert = db.prepare('INSERT INTO output_world_tiles (project, day, q, r) VALUES (?, ?, ?, ?)')
  const statements = [abortIfMapChanged, ...tiles.map((tile) => insert.bind(tile.project, tile.day, tile.q, tile.r))]
  statements.push(
    db
      .prepare(
        `INSERT INTO output_world_meta (id, updated_at) VALUES (?, ?)
         ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at`,
      )
      .bind(META_ROW_ID, receivedAt),
  )
  await db.batch(statements)
}
