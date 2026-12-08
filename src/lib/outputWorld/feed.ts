/**
 * The public output-world feed: what Bullpen may send to kgeng.dev, and nothing more.
 *
 * One entry per shipped change, holding only the approved project key (or null for the unnamed
 * bucket) and the day it shipped. No ticket ids, titles, authors, usage or times of day. Every
 * level rejects unknown fields, so a sender bug that adds private detail fails loudly (400)
 * instead of being stored.
 */
import { PUBLIC_PROJECT_NAMES } from '../outputCity/publicNames'

export const FEED_VERSION = 1
export const MAX_FEED_CHANGES = 5000

/** First and last year a ship day may fall in; rejects typos like 0026-12-01. */
const MIN_YEAR = 2020
const MAX_YEAR = 2100
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
/** ISO 8601 UTC ending in Z, with optional milliseconds. */
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/
const FEED_KEYS = ['version', 'generated_at', 'changes']
const CHANGE_KEYS = ['project', 'day']

export interface FeedChange {
  /** An approved project key, or null for changes that belong to no approved project. */
  project: string | null
  /** Calendar day the change shipped, YYYY-MM-DD. */
  day: string
}

export interface OutputWorldFeed {
  version: typeof FEED_VERSION
  generated_at: string
  changes: FeedChange[]
}

export type FeedParseResult = { ok: true; feed: OutputWorldFeed } | { ok: false; message: string }

class FeedError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireExactRecord(value: unknown, label: string, keys: string[]): Record<string, unknown> {
  if (!isRecord(value)) throw new FeedError(`${label} must be an object`)
  const unknownKey = Object.keys(value).find((key) => !keys.includes(key))
  if (unknownKey !== undefined) throw new FeedError(`${label} has unknown field '${unknownKey}'`)
  const missingKey = keys.find((key) => !(key in value))
  if (missingKey !== undefined) throw new FeedError(`${label} is missing '${missingKey}'`)
  return value
}

/** True for a real calendar day inside the accepted years. */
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
  const record = requireExactRecord(raw, label, CHANGE_KEYS)
  const { project, day } = record
  if (project !== null && (typeof project !== 'string' || !PUBLIC_PROJECT_NAMES.has(project))) {
    throw new FeedError(`${label}.project must be null or an approved project key`)
  }
  if (typeof day !== 'string' || !isValidDay(day)) {
    throw new FeedError(`${label}.day must be a calendar day (YYYY-MM-DD)`)
  }
  return { project, day }
}

function parseFeed(raw: unknown): OutputWorldFeed {
  const record = requireExactRecord(raw, 'feed', FEED_KEYS)
  if (record.version !== FEED_VERSION) throw new FeedError(`version must be ${FEED_VERSION}`)
  const generatedAt = record.generated_at
  if (typeof generatedAt !== 'string' || !ISO_UTC_PATTERN.test(generatedAt) || Number.isNaN(Date.parse(generatedAt))) {
    throw new FeedError('generated_at must be an ISO 8601 UTC timestamp ending in Z')
  }
  if (!Array.isArray(record.changes)) throw new FeedError('changes must be an array')
  if (record.changes.length > MAX_FEED_CHANGES) {
    throw new FeedError(`changes must have at most ${MAX_FEED_CHANGES} entries`)
  }
  return { version: FEED_VERSION, generated_at: generatedAt, changes: record.changes.map(parseChange) }
}

/** Validates a raw feed and rebuilds it from allowlisted fields only. */
export function parseOutputWorldFeed(raw: unknown): FeedParseResult {
  try {
    return { ok: true, feed: parseFeed(raw) }
  } catch (err) {
    if (err instanceof FeedError) return { ok: false, message: err.message }
    throw err
  }
}
