/**
 * A project's story from its public ship days (SITE-67): what /world shows when you open a project.
 * Input is only what the public feed carries (a day per change, plus a public title when Bullpen sends one).
 */
import { dayFromSerial, daySerial } from './stats'

/** Project panel designs on trial (SITE-67), picked with `?story=` on /world. 'list' is the old list of days. */
export const STORY_VARIANTS = ['timeline', 'skyline', 'chapters'] as const
export type StoryVariant = (typeof STORY_VARIANTS)[number] | 'list'

export interface StoryChange {
  day: string
  /** Public one-line summary of the change; absent until the feed carries it. */
  title?: string | null
}

export interface StoryDay {
  day: string
  changes: StoryChange[]
  /** 1-based number of this project's first change on this day. */
  firstNumber: number
}

export interface Milestone {
  /** 1 is the first ship. */
  n: number
  day: string
  title: string | null
}

export interface Span {
  start: string
  end: string
  /** Calendar days from start to end inclusive. */
  days: number
}

export interface Run extends Span {
  changes: number
}

export interface Chapter extends Run {
  activeDays: StoryDay[]
}

export interface Story {
  first: string
  last: string
  changes: number
  /** Days with at least one change. */
  activeDays: number
  /** Calendar days from the first change to the last, inclusive. */
  spanDays: number
  days: StoryDay[]
  milestones: Milestone[]
  busiest: { day: string; changes: number }
  /** Days in a row with changes, two days or longer, oldest first. */
  runs: Run[]
  bestRun: Run
  /** Gaps between ship days of at least QUIET_DAYS days, oldest first. */
  quiets: Span[]
  longestQuiet: Span | null
  /** Bursts of work separated by quiet spells of at least CHAPTER_BREAK days. */
  chapters: Chapter[]
}

const MILESTONES = [1, 10, 25, 50, 100, 250, 500, 1000]
export const QUIET_DAYS = 3
export const CHAPTER_BREAK = 5

function span(start: number, end: number): Span {
  return { start: dayFromSerial(start), end: dayFromSerial(end), days: end - start + 1 }
}

/** Changes may arrive in any order; the story is told oldest first. Returns null for no changes. */
export function storyOf(changes: readonly StoryChange[]): Story | null {
  if (changes.length === 0) return null
  const sorted = changes.map((change, i) => ({ change, i })).sort((a, b) => a.change.day.localeCompare(b.change.day) || a.i - b.i).map(({ change }) => change)

  const days: StoryDay[] = []
  sorted.forEach((change, i) => {
    const current = days[days.length - 1]
    if (current?.day === change.day) current.changes.push(change)
    else days.push({ day: change.day, changes: [change], firstNumber: i + 1 })
  })

  const milestones = MILESTONES.filter((n) => n <= sorted.length).map((n) => ({ n, day: sorted[n - 1].day, title: sorted[n - 1].title ?? null }))
  const busiest = days.reduce((a, b) => (b.changes.length > a.changes.length ? b : a))

  const serials = days.map((d) => daySerial(d.day))
  const runs: Run[] = []
  const quiets: Span[] = []
  const chapters: Chapter[] = []
  let runStart = 0
  let chapterStart = 0
  const closeRun = (end: number) => {
    if (end > runStart) runs.push({ ...span(serials[runStart], serials[end]), changes: days.slice(runStart, end + 1).reduce((n, d) => n + d.changes.length, 0) })
  }
  const closeChapter = (end: number) => {
    const activeDays = days.slice(chapterStart, end + 1)
    chapters.push({ ...span(serials[chapterStart], serials[end]), changes: activeDays.reduce((n, d) => n + d.changes.length, 0), activeDays })
  }
  for (let i = 1; i <= serials.length; i++) {
    const gap = i < serials.length ? serials[i] - serials[i - 1] - 1 : Infinity
    if (gap > 0) {
      closeRun(i - 1)
      runStart = i
    }
    if (i < serials.length && gap >= QUIET_DAYS) quiets.push(span(serials[i - 1] + 1, serials[i] - 1))
    if (gap >= CHAPTER_BREAK) {
      closeChapter(i - 1)
      chapterStart = i
    }
  }

  const first = days[0].day
  const last = days[days.length - 1].day
  const single: Run = { start: first, end: first, days: 1, changes: days[0].changes.length }
  return {
    first,
    last,
    changes: sorted.length,
    activeDays: days.length,
    spanDays: serials[serials.length - 1] - serials[0] + 1,
    days,
    milestones,
    busiest: { day: busiest.day, changes: busiest.changes.length },
    runs,
    bestRun: runs.reduce((a, b) => (b.days > a.days || (b.days === a.days && b.changes > a.changes) ? b : a), single),
    quiets,
    longestQuiet: quiets.reduce<Span | null>((a, b) => (a === null || b.days > a.days ? b : a), null),
    chapters,
  }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "oct 21" */
export function shortDay(day: string): string {
  return `${MONTHS[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`
}

/** "oct 21 – 24", "oct 30 – nov 2", or one day. */
export function spanLabel({ start, end }: Span): string {
  if (start === end) return shortDay(start)
  return start.slice(0, 7) === end.slice(0, 7) ? `${shortDay(start)} – ${Number(end.slice(8, 10))}` : `${shortDay(start)} – ${shortDay(end)}`
}

export function ordinal(n: number): string {
  const tens = n % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return `${n}${suffix}`
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
