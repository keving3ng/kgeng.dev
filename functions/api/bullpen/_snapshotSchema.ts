/**
 * Allowlist schema for the public Bullpen office snapshot (BULLPEN-29), shown on /bullpen.
 *
 * The snapshot is public, so every level rejects unknown fields instead of dropping them: a
 * Bullpen bug that adds ticket text, prompts, repo paths or secrets fails loudly (400) rather
 * than leaking. Names are restricted to a plain character set and short lengths.
 */

export const WORKER_STATES = ['idle', 'working', 'blocked'] as const
export type WorkerState = (typeof WORKER_STATES)[number]

export interface BullpenWorker {
  id: string
  name: string
  state: WorkerState
  /** Public project name; Bullpen omits it for private projects. */
  project?: string
}

export interface BullpenDailyCounts {
  ticketsDone: number
  deploys: number
}

export interface BullpenSnapshot {
  /** ISO 8601 time Bullpen built the snapshot. */
  generatedAt: string
  workers: BullpenWorker[]
  today: BullpenDailyCounts
}

export type SnapshotParseResult = { ok: true; snapshot: BullpenSnapshot } | { ok: false; message: string }

const MAX_WORKERS = 50
const MAX_NAME_LENGTH = 40
const MAX_PROJECT_LENGTH = 60
const MAX_DAILY_COUNT = 10_000
const WORKER_ID_PATTERN = /^[a-z0-9-]{1,40}$/
/** Letters, digits, spaces and . _ ' - only: no markup, slashes or control characters. */
const PLAIN_TEXT_PATTERN = /^[\p{L}\p{N} ._'-]+$/u
/** Full ISO 8601 UTC timestamp, as `Date.prototype.toISOString` produces. */
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

const SNAPSHOT_KEYS = ['generatedAt', 'workers', 'today']
const WORKER_KEYS = ['id', 'name', 'state', 'project']
const COUNT_KEYS = ['ticketsDone', 'deploys']

class SnapshotError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireRecord(value: unknown, label: string, allowedKeys: string[]): Record<string, unknown> {
  if (!isRecord(value)) throw new SnapshotError(`${label} must be an object`)
  const unknownKey = Object.keys(value).find((key) => !allowedKeys.includes(key))
  if (unknownKey !== undefined) throw new SnapshotError(`${label} has unknown field '${unknownKey}'`)
  return value
}

function requirePlainText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > maxLength || !PLAIN_TEXT_PATTERN.test(value)) {
    throw new SnapshotError(`${label} must be 1-${maxLength} letters, digits, spaces or . _ ' -`)
  }
  return value
}

function requireCount(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_DAILY_COUNT) {
    throw new SnapshotError(`${label} must be an integer from 0 to ${MAX_DAILY_COUNT}`)
  }
  return value
}

function requireTimestamp(value: unknown): string {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_PATTERN.test(value) || Number.isNaN(Date.parse(value))) {
    throw new SnapshotError('generatedAt must be an ISO 8601 UTC timestamp')
  }
  return value
}

function isWorkerState(value: unknown): value is WorkerState {
  return WORKER_STATES.some((state) => state === value)
}

function parseWorker(raw: unknown, index: number): BullpenWorker {
  const label = `workers[${index}]`
  const record = requireRecord(raw, label, WORKER_KEYS)

  if (typeof record.id !== 'string' || !WORKER_ID_PATTERN.test(record.id)) {
    throw new SnapshotError(`${label}.id must match [a-z0-9-]{1,40}`)
  }
  if (!isWorkerState(record.state)) {
    throw new SnapshotError(`${label}.state must be one of ${WORKER_STATES.join(', ')}`)
  }

  const worker: BullpenWorker = {
    id: record.id,
    name: requirePlainText(record.name, `${label}.name`, MAX_NAME_LENGTH),
    state: record.state,
  }
  if ('project' in record) {
    worker.project = requirePlainText(record.project, `${label}.project`, MAX_PROJECT_LENGTH)
  }
  return worker
}

function parseWorkers(raw: unknown): BullpenWorker[] {
  if (!Array.isArray(raw)) throw new SnapshotError('workers must be an array')
  if (raw.length > MAX_WORKERS) throw new SnapshotError(`workers must have at most ${MAX_WORKERS} entries`)

  const workers = raw.map(parseWorker)
  const ids = new Set(workers.map((worker) => worker.id))
  if (ids.size !== workers.length) throw new SnapshotError('worker ids must be unique')
  return workers
}

function parseCounts(raw: unknown): BullpenDailyCounts {
  const record = requireRecord(raw, 'today', COUNT_KEYS)
  return {
    ticketsDone: requireCount(record.ticketsDone, 'today.ticketsDone'),
    deploys: requireCount(record.deploys, 'today.deploys'),
  }
}

/** Validates a raw snapshot and rebuilds it from allowlisted fields only. */
export function parseBullpenSnapshot(raw: unknown): SnapshotParseResult {
  try {
    const record = requireRecord(raw, 'snapshot', SNAPSHOT_KEYS)
    return {
      ok: true,
      snapshot: {
        generatedAt: requireTimestamp(record.generatedAt),
        workers: parseWorkers(record.workers),
        today: parseCounts(record.today),
      },
    }
  } catch (err) {
    if (err instanceof SnapshotError) return { ok: false, message: err.message }
    throw err
  }
}
