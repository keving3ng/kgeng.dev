/**
 * Output city (SITE-36): turns shipped history into city data.
 *
 * Preview only for now: nothing on the site imports this yet. `scripts/output-city/build-preview.ts`
 * feeds it real git history and writes a local HTML file for Kevin to try.
 *
 * Rules:
 * - A city counts shipped changes, not commits: commits naming the same ticket are one change,
 *   dated by the last of them (when it landed). Commits with no ticket are one change each.
 *   Redeploy-only and merge commits are not changes.
 * - Every change adds a floor to a building on its street (the commit scope, e.g. `trips`).
 *   A full building starts a new one beside it, so busy streets turn into blocks.
 * - The public city is built from counts and dates only, by `toPublicCity`; ticket text, authors
 *   and project names that are not on the allowlist never enter it.
 */

export interface GitCommit {
  sha: string
  /** ISO 8601; the committer date, i.e. when the commit landed. */
  date: string
  author: string
  subject: string
  body: string
}

export type ChangeKind = 'feat' | 'fix' | 'refactor' | 'test' | 'style' | 'chore' | 'docs' | 'other'

export interface ShippedChange {
  /** Ticket id (e.g. `SITE-34`), or the short sha when the commit names no ticket. */
  id: string
  ticket: string | null
  shippedAt: string
  kind: ChangeKind
  street: string
  title: string
  why: string
  who: string[]
  commits: number
}

export interface Building {
  id: string
  street: string
  changes: ShippedChange[]
}

export interface ProjectHistory {
  key: string
  label: string
  /** false when only part of the history is known (e.g. only the last ship). */
  complete: boolean
  changes: ShippedChange[]
}

export const FLOORS_PER_BUILDING = 8

const TICKET_PATTERN = /\b([A-Z][A-Z0-9]*-\d+)\b/
const CONVENTIONAL_PATTERN = /^(\w+)(?:\(([^)]*)\))?!?:\s*(.+)$/
const KINDS: ChangeKind[] = ['feat', 'fix', 'refactor', 'test', 'style', 'chore', 'docs']
const NOT_A_CHANGE = [/^merge\b/i, /^chore(\([^)]*\))?:\s*redeploy\b/i]
const TRAILER_PATTERN = /^[\w-]+:\s/
const CO_AUTHOR_PATTERN = /^co-authored-by:\s*([^<]+?)\s*</i

function parseSubject(subject: string): { kind: ChangeKind; scope: string | null; title: string } {
  const match = CONVENTIONAL_PATTERN.exec(subject)
  if (!match) return { kind: 'other', scope: null, title: subject }
  const type = match[1].toLowerCase()
  const kind = KINDS.find((k) => k === type) ?? 'other'
  return { kind, scope: match[2] ?? null, title: match[3] }
}

/** First body paragraph that is not trailers: the commit's "why", when it has one. */
function whyOf(body: string): string {
  const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  const prose = paragraphs.find((p) => !p.split('\n').every((line) => TRAILER_PATTERN.test(line)))
  return prose ? prose.replace(/\s+/g, ' ') : ''
}

function whoOf(commit: GitCommit): string[] {
  const coAuthors = commit.body
    .split('\n')
    .map((line) => CO_AUTHOR_PATTERN.exec(line.trim())?.[1])
    .filter((name): name is string => Boolean(name))
  return [commit.author, ...coAuthors]
}

/** Groups commits into shipped changes, oldest first. */
export function changesFromCommits(commits: GitCommit[]): ShippedChange[] {
  const byId = new Map<string, ShippedChange>()
  const sorted = [...commits].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  for (const commit of sorted) {
    if (NOT_A_CHANGE.some((pattern) => pattern.test(commit.subject))) continue
    const { kind, scope, title } = parseSubject(commit.subject)
    const ticket = TICKET_PATTERN.exec(commit.subject)?.[1] ?? null
    const scopeWithoutTicket = scope?.replace(TICKET_PATTERN, '').replace(/[\s,]+/g, ' ').trim().toLowerCase()
    const street = scopeWithoutTicket || 'main street'
    const id = ticket ?? commit.sha.slice(0, 7)
    const existing = byId.get(id)
    if (existing) {
      // A ticket ships when its last commit lands; it keeps the street it started on.
      existing.shippedAt = commit.date
      existing.commits += 1
      existing.who = [...new Set([...existing.who, ...whoOf(commit)])]
      existing.why ||= whyOf(commit.body)
      if (existing.kind !== 'feat' && kind === 'feat') existing.kind = 'feat'
      continue
    }
    byId.set(id, { id, ticket, shippedAt: commit.date, kind, street, title, why: whyOf(commit.body), who: whoOf(commit), commits: 1 })
  }
  return [...byId.values()].sort((a, b) => Date.parse(a.shippedAt) - Date.parse(b.shippedAt))
}

/** Places changes (oldest first) into buildings: one floor each, new building when full. */
export function buildingsFor(changes: ShippedChange[], floorsPerBuilding = FLOORS_PER_BUILDING): Building[] {
  const buildings: Building[] = []
  const openByStreet = new Map<string, Building>()
  for (const change of changes) {
    let building = openByStreet.get(change.street)
    if (!building || building.changes.length >= floorsPerBuilding) {
      const number = buildings.filter((b) => b.street === change.street).length + 1
      building = { id: `${change.street}#${number}`, street: change.street, changes: [] }
      buildings.push(building)
      openByStreet.set(change.street, building)
    }
    building.changes.push(change)
  }
  return buildings
}

export function dayOf(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10)
}

function addDays(day: string, delta: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}

export interface Streaks {
  /** Consecutive days with a ship, ending on `asOf` (or the day before, if `asOf` has none yet). */
  current: number
  longest: number
  activeDays: number
}

/** Streaks over UTC days with at least one shipped change, up to and including `asOf`. */
export function streaksOf(shippedAt: string[], asOf: string): Streaks {
  const days = new Set(shippedAt.map(dayOf).filter((day) => day <= asOf))
  let longest = 0
  for (const day of days) {
    if (days.has(addDays(day, -1))) continue
    let length = 1
    while (days.has(addDays(day, length))) length += 1
    longest = Math.max(longest, length)
  }
  let current = 0
  let cursor = days.has(asOf) ? asOf : addDays(asOf, -1)
  while (days.has(cursor)) {
    current += 1
    cursor = addDays(cursor, -1)
  }
  return { current, longest, activeDays: days.size }
}

export interface PublicBuilding {
  floors: string[]
}

export interface PublicProject {
  /** Allowlisted label, or null: the city shows an unnamed neighbourhood. */
  label: string | null
  complete: boolean
  buildings: PublicBuilding[]
}

/**
 * The public city: per building, only the day each floor shipped. No ticket ids or text, no
 * authors, no street names; project names only when allowlisted, and project order shuffled
 * by name so an unnamed neighbourhood can't be identified by its position in a list.
 */
export function toPublicCity(projects: ProjectHistory[], allowlist: ReadonlySet<string>): PublicProject[] {
  return projects
    .map((project) => ({
      label: allowlist.has(project.key) ? project.label : null,
      complete: project.complete,
      buildings: buildingsFor(project.changes).map((b) => ({ floors: b.changes.map((c) => dayOf(c.shippedAt)) })),
    }))
    .sort((a, b) => (a.label ?? '￿').localeCompare(b.label ?? '￿'))
}
