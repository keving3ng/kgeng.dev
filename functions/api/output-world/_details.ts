import type { TileDetail, WorldDetails } from '../../../src/lib/outputWorld/details'

export const NEEDS_DETAILS_MIGRATION = 'the private world view needs a database update (migration 0015)'

interface DetailRow {
  ref: string
  project: string
  title: string | null
  why: string | null
  who: string | null
  claude_cost_usd: number | null
}

export function isMissingDetailsTable(err: unknown): boolean {
  return err instanceof Error && /no such table:? (main\.)?output_world_details/i.test(err.message)
}

export async function saveDetails(db: D1Database, details: WorldDetails): Promise<void> {
  if (details.changes.length === 0) return
  const upsert = db.prepare(
    `INSERT INTO output_world_details
       (ref, tile_project, tile_day, tile_n, project, title, why, who, claude_cost_usd, generated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(ref) DO UPDATE SET
       tile_project = excluded.tile_project, tile_day = excluded.tile_day, tile_n = excluded.tile_n,
       project = excluded.project, title = excluded.title, why = excluded.why, who = excluded.who,
       claude_cost_usd = excluded.claude_cost_usd, generated_at = excluded.generated_at
     WHERE excluded.generated_at >= output_world_details.generated_at`,
  )
  await db.batch(
    details.changes.map(({ ref, tile, project, title, why, who, usage }) =>
      upsert.bind(ref, tile.project, tile.day, tile.n, project, title, why, who, usage.claude_cost_usd, details.generatedAt),
    ),
  )
}

export async function tileExists(db: D1Database, tileId: number): Promise<boolean> {
  return (await db.prepare('SELECT id FROM output_world_tiles WHERE id = ?').bind(tileId).first()) !== null
}

export async function loadTileDetail(db: D1Database, tileId: number): Promise<TileDetail | null> {
  const row = await db
    .prepare(
      `SELECT d.ref, d.project, d.title, d.why, d.who, d.claude_cost_usd
       FROM output_world_tiles t
       JOIN output_world_details d
         ON d.tile_day = t.day AND d.tile_project IS t.project
        AND d.tile_n = (SELECT COUNT(*) FROM output_world_tiles e WHERE e.day = t.day AND e.project IS t.project AND e.id < t.id)
       WHERE t.id = ?
       ORDER BY d.generated_at DESC, d.ref
       LIMIT 1`,
    )
    .bind(tileId)
    .first<DetailRow>()
  if (!row) return null
  const { claude_cost_usd, ...rest } = row
  return { ...rest, usage: { claude_cost_usd } }
}
