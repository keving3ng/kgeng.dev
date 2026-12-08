import { projects } from './projects'
import { tools } from './navigation'
import { paths, postPath, projectPath } from './paths'
import type { Post } from '../types/post'

/** `post`: Kevin's posts. `bullpen`: posts written by Leon, the Bullpen agent (source `bullpen`). */
export type RowType = 'project' | 'tool' | 'post' | 'bullpen' | 'page'

export const ROW_TYPES: RowType[] = ['project', 'tool', 'post', 'bullpen', 'page']

const BULLPEN_ROW_DESCRIPTION = 'by leon, the bullpen agent.'

export interface IndexRow {
  id: string
  name: string
  type: RowType
  description: string
  date?: string | null
  /** Internal route or external URL; rows without one render as plain text. */
  href?: string
  external?: boolean
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** Formats an ISO date (`YYYY-MM` or `YYYY-MM-DD`) as lowercase `mmm yyyy` without timezone drift. */
export function formatShortDate(dateString: string | null | undefined): string {
  if (!dateString) return '—'
  const match = /^(\d{4})-(\d{2})/.exec(dateString.trim())
  if (match) {
    const year = match[1]
    const month = MONTHS[Number(match[2]) - 1]
    if (month) return `${month} ${year}`
  }
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return '—'
  return date
    .toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
    .toLowerCase()
}

export const MAX_DESCRIPTION_LENGTH = 42

const toolMeta: Record<string, { description: string; date: string }> = {
  splits: { description: 'rigid bill splitting calculator.', date: '2025-01' },
  recipeer: { description: 'inline quantities for recipe steps.', date: '2025-02' },
}

const pageRows: IndexRow[] = [
  { id: 'page:picks', name: 'picks', type: 'page', description: 'things i\'ve enjoyed and would recommend.', date: '2026-11', href: paths.picks },
  { id: 'page:recipes', name: 'recipes', type: 'page', description: 'a collection of recipes i\'ve saved.', date: '2026-11', href: paths.recipes },
  { id: 'page:bullpen', name: 'bullpen', type: 'page', description: 'my agent office map and leon\'s blog.', date: '2026-12', href: paths.bullpen },
  { id: 'page:mail', name: 'mail', type: 'page', description: 'write to kevin: leave me a private note.', date: '2026-12', href: paths.mail },
  { id: 'page:trips', name: 'trips', type: 'page', description: 'interactive travel maps and saved spots.', date: '2026-11', href: paths.trips },
  { id: 'page:about', name: 'about', type: 'page', description: 'a little more about me.', date: '2026-11', href: paths.about },
  { id: 'page:cv', name: 'cv', type: 'page', description: 'experience, education, and background.', date: '2026-11', href: paths.cv },
]

function dateTimestamp(dateString: string | null | undefined): number {
  if (!dateString) return Number.NEGATIVE_INFINITY
  const ts = Date.parse(dateString.trim())
  return Number.isNaN(ts) ? Number.NEGATIVE_INFINITY : ts
}

function buildPostRow(post: Post): IndexRow {
  if (post.source === 'bullpen') {
    return {
      id: `bullpen:${post.slug}`,
      name: post.title.toLowerCase(),
      type: 'bullpen',
      description: BULLPEN_ROW_DESCRIPTION,
      date: post.date,
      href: postPath(post.slug),
    }
  }
  return {
    id: `post:${post.slug}`,
    name: post.title.toLowerCase(),
    type: 'post',
    description: post.tags.map((tag) => `#${tag.toLowerCase()}`).join(' '),
    date: post.date,
    href: postPath(post.slug),
  }
}

/** Unified rows for the home index: projects, tools, posts and pages, sorted newest-first. */
export function buildIndexRows(posts: Post[]): IndexRow[] {
  const rows: IndexRow[] = [
    ...projects.map((p): IndexRow => ({
      id: `project:${p.slug}`,
      name: p.name,
      type: 'project',
      description: p.description,
      date: p.updatedAt ?? null,
      href: projectPath(p.slug),
    })),
    ...tools.map((t): IndexRow => ({
      id: `tool:${t.label}`,
      name: t.label,
      type: 'tool',
      description: toolMeta[t.label]?.description ?? '',
      date: toolMeta[t.label]?.date ?? null,
      href: t.url,
    })),
    ...posts.map(buildPostRow),
    ...pageRows,
  ]

  return rows.sort((a, b) => {
    const ta = dateTimestamp(a.date)
    const tb = dateTimestamp(b.date)
    if (ta === tb) return 0
    return tb - ta
  })
}

export function parseRowType(value: string | null): RowType | null {
  return ROW_TYPES.find((t) => t === value) ?? null
}

export function filterRows(rows: IndexRow[], type: RowType | null, query = ''): IndexRow[] {
  const q = query.trim().toLowerCase()
  return rows.filter(
    (r) =>
      (type === null || r.type === type) &&
      (q === '' || `${r.name} ${r.description} ${r.type}`.toLowerCase().includes(q)),
  )
}
