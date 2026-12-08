/**
 * Allowlist schema (version 1) for the public Bullpen office snapshot (BULLPEN-29), shown on
 * /bullpen. Agreed with Bullpen's side; Bullpen also filters private data before sending.
 *
 * The snapshot is public, so every level rejects unknown keys instead of dropping them: a
 * Bullpen bug that adds ticket text, prompts, hostnames or error text fails loudly (400) rather
 * than leaking. There are no free-text fields: only enums, ids, short labels and counts.
 *
 * `mail` (mail room build ticket 5, docs/mail-room.md) is optional so snapshots from a Bullpen that
 * does not send it yet stay valid. It is a single count: no note text, names or receipt codes.
 */

export const SNAPSHOT_VERSION = 1

export const AGENT_ROLES = ['chief_of_staff', 'triage', 'coordinator'] as const
export type AgentRole = (typeof AGENT_ROLES)[number]

export const AGENT_STATES = ['idle', 'working', 'blocked', 'paused'] as const
export type AgentState = (typeof AGENT_STATES)[number]

export interface BullpenAgent {
  id: string
  role: AgentRole
  state: AgentState
  /** A `projects[].key`, or null (also null for projects not on Bullpen's public allowlist). */
  project: string | null
  since: string
}

export interface BullpenProject {
  key: string
  label: string
  ready: number
  running: boolean
  last_shipped_at: string | null
}

export interface BullpenTotals {
  shipped_24h: number
  runs_24h: number
  triaged_24h: number
}

export interface BullpenMail {
  /** Mail room notes Leon delivered to Kevin today (count only). */
  delivered_today: number
}

export interface BullpenSnapshot {
  version: typeof SNAPSHOT_VERSION
  generated_at: string
  agents: BullpenAgent[]
  projects: BullpenProject[]
  totals: BullpenTotals
  mail?: BullpenMail
}

export type SnapshotParseResult = { ok: true; snapshot: BullpenSnapshot } | { ok: false; message: string }

const MAX_AGENTS = 12
const MAX_PROJECTS = 20
const MAX_READY = 999
const MAX_TOTAL = 9999
const MAX_LABEL_LENGTH = 40
const AGENT_ID_PATTERN = /^(leon|tess|coord-[0-9]{1,2})$/
const PROJECT_KEY_PATTERN = /^[a-z0-9-]{2,40}$/
/** Letters, digits, space, `.` and `-` only. */
const LABEL_PATTERN = /^[\p{L}\p{N} .-]+$/u
/** ISO 8601 UTC ending in Z, with optional milliseconds. */
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

const MAX_MAIL_TODAY = 999
const SNAPSHOT_KEYS = ['version', 'generated_at', 'agents', 'projects', 'totals']
const OPTIONAL_SNAPSHOT_KEYS = ['mail']
const MAIL_KEYS = ['delivered_today']
const AGENT_KEYS = ['id', 'role', 'state', 'project', 'since']
const PROJECT_KEYS = ['key', 'label', 'ready', 'running', 'last_shipped_at']
const TOTALS_KEYS = ['shipped_24h', 'runs_24h', 'triaged_24h']

class SnapshotError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Requires an object with every key in `keys`, optionally some of `optionalKeys`, and no others. */
function requireExactRecord(value: unknown, label: string, keys: string[], optionalKeys: string[] = []): Record<string, unknown> {
  if (!isRecord(value)) throw new SnapshotError(`${label} must be an object`)
  const unknownKey = Object.keys(value).find((key) => !keys.includes(key) && !optionalKeys.includes(key))
  if (unknownKey !== undefined) throw new SnapshotError(`${label} has unknown field '${unknownKey}'`)
  const missingKey = keys.find((key) => !(key in value))
  if (missingKey !== undefined) throw new SnapshotError(`${label} is missing '${missingKey}'`)
  return value
}

function requireArray(value: unknown, label: string, maxLength: number): unknown[] {
  if (!Array.isArray(value)) throw new SnapshotError(`${label} must be an array`)
  if (value.length > maxLength) throw new SnapshotError(`${label} must have at most ${maxLength} entries`)
  return value
}

function requireTimestamp(value: unknown, label: string): string {
  if (typeof value !== 'string' || !ISO_UTC_PATTERN.test(value) || Number.isNaN(Date.parse(value))) {
    throw new SnapshotError(`${label} must be an ISO 8601 UTC timestamp ending in Z`)
  }
  return value
}

function requireInteger(value: unknown, label: string, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) {
    throw new SnapshotError(`${label} must be an integer from 0 to ${max}`)
  }
  return value
}

function requireMatch(value: unknown, label: string, pattern: RegExp): string {
  if (typeof value !== 'string' || !pattern.test(value)) throw new SnapshotError(`${label} must match ${pattern.source}`)
  return value
}

function requireEnum<T extends string>(value: unknown, label: string, allowed: readonly T[]): T {
  const match = allowed.find((option) => option === value)
  if (match === undefined) throw new SnapshotError(`${label} must be one of ${allowed.join(', ')}`)
  return match
}

function requireUnique(values: string[], label: string): void {
  if (new Set(values).size !== values.length) throw new SnapshotError(`${label} must be unique`)
}

function parseProject(raw: unknown, index: number): BullpenProject {
  const label = `projects[${index}]`
  const record = requireExactRecord(raw, label, PROJECT_KEYS)
  if (typeof record.running !== 'boolean') throw new SnapshotError(`${label}.running must be a boolean`)
  const projectLabel = record.label
  if (typeof projectLabel !== 'string' || projectLabel.length > MAX_LABEL_LENGTH || !LABEL_PATTERN.test(projectLabel)) {
    throw new SnapshotError(`${label}.label must be 1-${MAX_LABEL_LENGTH} letters, digits, spaces, . or -`)
  }
  return {
    key: requireMatch(record.key, `${label}.key`, PROJECT_KEY_PATTERN),
    label: projectLabel,
    ready: requireInteger(record.ready, `${label}.ready`, MAX_READY),
    running: record.running,
    last_shipped_at: record.last_shipped_at === null ? null : requireTimestamp(record.last_shipped_at, `${label}.last_shipped_at`),
  }
}

function parseAgent(raw: unknown, index: number, projectKeys: Set<string>): BullpenAgent {
  const label = `agents[${index}]`
  const record = requireExactRecord(raw, label, AGENT_KEYS)
  const project = record.project === null ? null : requireMatch(record.project, `${label}.project`, PROJECT_KEY_PATTERN)
  if (project !== null && !projectKeys.has(project)) {
    throw new SnapshotError(`${label}.project must be null or a projects[].key`)
  }
  return {
    id: requireMatch(record.id, `${label}.id`, AGENT_ID_PATTERN),
    role: requireEnum(record.role, `${label}.role`, AGENT_ROLES),
    state: requireEnum(record.state, `${label}.state`, AGENT_STATES),
    project,
    since: requireTimestamp(record.since, `${label}.since`),
  }
}

function parseTotals(raw: unknown): BullpenTotals {
  const record = requireExactRecord(raw, 'totals', TOTALS_KEYS)
  return {
    shipped_24h: requireInteger(record.shipped_24h, 'totals.shipped_24h', MAX_TOTAL),
    runs_24h: requireInteger(record.runs_24h, 'totals.runs_24h', MAX_TOTAL),
    triaged_24h: requireInteger(record.triaged_24h, 'totals.triaged_24h', MAX_TOTAL),
  }
}

function parseMail(raw: unknown): BullpenMail {
  const record = requireExactRecord(raw, 'mail', MAIL_KEYS)
  return { delivered_today: requireInteger(record.delivered_today, 'mail.delivered_today', MAX_MAIL_TODAY) }
}

function parseSnapshot(raw: unknown): BullpenSnapshot {
  const record = requireExactRecord(raw, 'snapshot', SNAPSHOT_KEYS, OPTIONAL_SNAPSHOT_KEYS)
  if (record.version !== SNAPSHOT_VERSION) throw new SnapshotError(`version must be ${SNAPSHOT_VERSION}`)

  const projects = requireArray(record.projects, 'projects', MAX_PROJECTS).map(parseProject)
  requireUnique(projects.map((p) => p.key), 'projects[].key')
  const projectKeys = new Set(projects.map((p) => p.key))

  const agents = requireArray(record.agents, 'agents', MAX_AGENTS).map((a, i) => parseAgent(a, i, projectKeys))
  requireUnique(agents.map((a) => a.id), 'agents[].id')

  return {
    version: SNAPSHOT_VERSION,
    generated_at: requireTimestamp(record.generated_at, 'generated_at'),
    agents,
    projects,
    totals: parseTotals(record.totals),
    ...(record.mail === undefined ? {} : { mail: parseMail(record.mail) }),
  }
}

/** Validates a raw snapshot and rebuilds it from allowlisted fields only. */
export function parseBullpenSnapshot(raw: unknown): SnapshotParseResult {
  try {
    return { ok: true, snapshot: parseSnapshot(raw) }
  } catch (err) {
    if (err instanceof SnapshotError) return { ok: false, message: err.message }
    throw err
  }
}
