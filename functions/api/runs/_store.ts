/** D1 reads and writes for runs (migration 0012). */
import type { StoredRun } from '../../../src/lib/runs/runLog'

interface RunRow {
  id: string
  started_at: string
  meters: number
  moving_seconds: number
  shape: string | null
}

/** More than a year of running, and plenty for this year's totals. */
const ROWS_READ = 1000

/** The stored shape, or null when there is none or it can't be read (one bad row must not break the page). */
function parseShape(text: string | null): number[] | null {
  if (text === null) return null
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  return Array.isArray(value) && value.every((n) => typeof n === 'number') ? value : null
}

export async function loadRuns(db: D1Database): Promise<StoredRun[]> {
  const { results } = await db
    .prepare('SELECT id, started_at, meters, moving_seconds, shape FROM runs ORDER BY started_at DESC LIMIT ?')
    .bind(ROWS_READ)
    .all<RunRow>()
  return results.map((row) => ({
    id: row.id,
    startedAt: row.started_at,
    meters: row.meters,
    movingSeconds: row.moving_seconds,
    shape: parseShape(row.shape),
  }))
}

/**
 * Adds runs, or updates ones already sent. A run sent again without samples keeps its shape.
 * One run can arrive under two ids (its Strava copy and its Garmin copy start at the same second),
 * so a run replaces any other run with the same start time.
 */
export async function saveRuns(db: D1Database, runs: readonly StoredRun[]): Promise<void> {
  if (runs.length === 0) return
  const dropCopy = db.prepare('DELETE FROM runs WHERE started_at = ? AND id <> ?')
  const upsert = db.prepare(
    `INSERT INTO runs (id, started_at, meters, moving_seconds, shape) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET started_at = excluded.started_at, meters = excluded.meters,
       moving_seconds = excluded.moving_seconds, shape = COALESCE(excluded.shape, runs.shape)`,
  )
  await db.batch(runs.flatMap((run) => [
    dropCopy.bind(run.startedAt, run.id),
    upsert.bind(run.id, run.startedAt, run.meters, run.movingSeconds, run.shape ? JSON.stringify(run.shape) : null),
  ]))
}
