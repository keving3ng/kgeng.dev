import { FeedError, requireEnvelope, requireExactRecord, requirePublicPair } from './feed'
import type { FeedChange } from './feed'

export const MAX_DETAIL_CHANGES = 100

const DETAIL_KEYS = ['ref', 'tile', 'project', 'title', 'why', 'who', 'usage']
const TILE_KEYS = ['project', 'day', 'n']
const USAGE_KEYS = ['claude_cost_usd']

export interface TileDetail {
  ref: string
  project: string
  title: string | null
  why: string | null
  who: string | null
  usage: { claude_cost_usd: number | null }
}

export interface PlacedDetail extends TileDetail {
  tile: FeedChange & { n: number }
}

export interface WorldDetails {
  generatedAt: string
  changes: PlacedDetail[]
}

export type DetailsParseResult = { ok: true; details: WorldDetails } | { ok: false; message: string }

function requireText(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new FeedError(`${label} must be a non-empty string`)
  return value
}

function requireTextOrNull(value: unknown, label: string): string | null {
  if (value !== null && typeof value !== 'string') throw new FeedError(`${label} must be a string or null`)
  return value
}

function requireCost(value: unknown, label: string): number | null {
  if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0)) {
    throw new FeedError(`${label} must be a number of at least 0, or null`)
  }
  return value
}

function parseDetail(raw: unknown, index: number): PlacedDetail {
  const label = `changes[${index}]`
  const record = requireExactRecord(raw, label, DETAIL_KEYS)
  const tile = requireExactRecord(record.tile, `${label}.tile`, TILE_KEYS)
  const usage = requireExactRecord(record.usage, `${label}.usage`, USAGE_KEYS)
  if (typeof tile.n !== 'number' || !Number.isSafeInteger(tile.n) || tile.n < 0) {
    throw new FeedError(`${label}.tile.n must be a whole number of at least 0`)
  }
  return {
    ref: requireText(record.ref, `${label}.ref`),
    tile: { ...requirePublicPair(tile, `${label}.tile`), n: tile.n },
    project: requireText(record.project, `${label}.project`),
    title: requireTextOrNull(record.title, `${label}.title`),
    why: requireTextOrNull(record.why, `${label}.why`),
    who: requireTextOrNull(record.who, `${label}.who`),
    usage: { claude_cost_usd: requireCost(usage.claude_cost_usd, `${label}.usage.claude_cost_usd`) },
  }
}

export function parseWorldDetails(raw: unknown): DetailsParseResult {
  try {
    const { generatedAt, changes } = requireEnvelope(raw, MAX_DETAIL_CHANGES)
    return { ok: true, details: { generatedAt: new Date(generatedAt).toISOString(), changes: changes.map(parseDetail) } }
  } catch (err) {
    if (err instanceof FeedError) return { ok: false, message: err.message }
    throw err
  }
}
