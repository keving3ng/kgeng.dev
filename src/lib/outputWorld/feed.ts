import { PUBLIC_PROJECT_NAMES } from '../outputCity/publicNames'

export const FEED_VERSION = 1
export const MAX_FEED_CHANGES = 5000

const MIN_YEAR = 2020
const MAX_YEAR = 2100
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/
const FEED_KEYS = ['version', 'generated_at', 'changes']
const CHANGE_KEYS = ['project', 'day']

export interface FeedChange {
  project: string | null
  day: string
}

export interface OutputWorldFeed {
  version: typeof FEED_VERSION
  generated_at: string
  changes: FeedChange[]
}

export type FeedParseResult = { ok: true; feed: OutputWorldFeed } | { ok: false; message: string }

export class FeedError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function requireExactRecord(value: unknown, label: string, keys: string[]): Record<string, unknown> {
  if (!isRecord(value)) throw new FeedError(`${label} must be an object`)
  const unknownKey = Object.keys(value).find((key) => !keys.includes(key))
  if (unknownKey !== undefined) throw new FeedError(`${label} has unknown field '${unknownKey}'`)
  const missingKey = keys.find((key) => !(key in value))
  if (missingKey !== undefined) throw new FeedError(`${label} is missing '${missingKey}'`)
  return value
}

export function isValidDay(value: string): boolean {
  const match = DAY_PATTERN.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  if (year < MIN_YEAR || year > MAX_YEAR) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function parseChange(raw: unknown, index: number): FeedChange {
  const label = `changes[${index}]`
  return requirePublicPair(requireExactRecord(raw, label, CHANGE_KEYS), label)
}

export function requirePublicPair(record: Record<string, unknown>, label: string): FeedChange {
  const { project, day } = record
  if (project !== null && (typeof project !== 'string' || !PUBLIC_PROJECT_NAMES.has(project))) {
    throw new FeedError(`${label}.project must be null or an approved project key`)
  }
  if (typeof day !== 'string' || !isValidDay(day)) {
    throw new FeedError(`${label}.day must be a calendar day (YYYY-MM-DD)`)
  }
  return { project, day }
}

export function requireEnvelope(raw: unknown, maxChanges: number): { generatedAt: string; changes: unknown[] } {
  const record = requireExactRecord(raw, 'feed', FEED_KEYS)
  if (record.version !== FEED_VERSION) throw new FeedError(`version must be ${FEED_VERSION}`)
  const generatedAt = record.generated_at
  if (typeof generatedAt !== 'string' || !ISO_UTC_PATTERN.test(generatedAt) || Number.isNaN(Date.parse(generatedAt))) {
    throw new FeedError('generated_at must be an ISO 8601 UTC timestamp ending in Z')
  }
  if (!Array.isArray(record.changes)) throw new FeedError('changes must be an array')
  if (record.changes.length > maxChanges) {
    throw new FeedError(`changes must have at most ${maxChanges} entries`)
  }
  return { generatedAt, changes: record.changes }
}

function parseFeed(raw: unknown): OutputWorldFeed {
  const { generatedAt, changes } = requireEnvelope(raw, MAX_FEED_CHANGES)
  return { version: FEED_VERSION, generated_at: generatedAt, changes: changes.map(parseChange) }
}

export function parseOutputWorldFeed(raw: unknown): FeedParseResult {
  try {
    return { ok: true, feed: parseFeed(raw) }
  } catch (err) {
    if (err instanceof FeedError) return { ok: false, message: err.message }
    throw err
  }
}
