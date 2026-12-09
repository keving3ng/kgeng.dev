import { profileShape, type StoredRun } from './runLog'

/**
 * What POST /api/cms/runs accepts: `{ version: 1, runs: [{ id, startedAt, meters, movingSeconds, altitude?, speed? }] }`.
 * Samples are turned into a shape here, so only the shape is stored. Anything else is refused.
 */

export const MAX_RUNS = 500
const MAX_SAMPLES = 5000
const RUN_FIELDS = new Set(['id', 'startedAt', 'meters', 'movingSeconds', 'altitude', 'speed'])
const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/
const ID = /^[0-9A-Za-z_-]{1,40}$/

export type RunFeedResult = { ok: true; runs: StoredRun[] } | { ok: false; message: string }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isPositive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0

function readSamples(value: unknown): number[] | null {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > MAX_SAMPLES) return null
  return value.every((sample) => typeof sample === 'number' && Number.isFinite(sample)) ? value : null
}

function readRun(value: unknown, index: number): StoredRun | string {
  if (!isRecord(value)) return `runs[${index}] must be an object`
  const unknownField = Object.keys(value).find((key) => !RUN_FIELDS.has(key))
  if (unknownField) return `runs[${index}].${unknownField} is not accepted`
  const { id, startedAt, meters, movingSeconds } = value
  if (typeof id !== 'string' || !ID.test(id)) return `runs[${index}].id must be letters, digits, - or _`
  if (typeof startedAt !== 'string' || !LOCAL_TIME.test(startedAt)) return `runs[${index}].startedAt must look like 2026-12-08T21:21:15`
  if (!isPositive(meters) || !isPositive(movingSeconds)) return `runs[${index}].meters and movingSeconds must be positive numbers`
  const [altitude, speed] = [readSamples(value.altitude), readSamples(value.speed)]
  if (!altitude || !speed) return `runs[${index}].altitude and speed must be lists of at most ${MAX_SAMPLES} numbers`
  return { id, startedAt, meters, movingSeconds: Math.round(movingSeconds), shape: profileShape(altitude, speed) }
}

export function parseRunFeed(body: unknown): RunFeedResult {
  if (!isRecord(body) || body.version !== 1) return { ok: false, message: 'body must be { version: 1, runs: [...] }' }
  if (!Array.isArray(body.runs) || body.runs.length > MAX_RUNS) return { ok: false, message: `runs must be a list of at most ${MAX_RUNS}` }
  const runs: StoredRun[] = []
  for (const [index, value] of body.runs.entries()) {
    const run = readRun(value, index)
    if (typeof run === 'string') return { ok: false, message: run }
    runs.push(run)
  }
  return { ok: true, runs }
}
