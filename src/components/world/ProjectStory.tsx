/**
 * The project panel on /world (SITE-67). Prototypes behind `?story=`: `timeline`, `skyline`, `chapters`.
 * Without the flag it is the old list of ship days, until Kevin picks one.
 */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { findProject } from '../../config/projects'
import { projectPath } from '../../config/paths'
import { daySerial, dayFromSerial } from '../../lib/outputWorld/stats'
import { QUIET_DAYS, ordinal, plural, shortDay, spanLabel, storyOf, type Story, type StoryChange, type StoryDay, type StoryVariant } from '../../lib/outputWorld/story'

interface Props {
  region: string
  changes: StoryChange[]
  variant: StoryVariant
}

const BADGE = 'inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-on-accent'

function milestoneLabel(n: number): string {
  return n === 1 ? 'first ship' : `${ordinal(n)} change`
}

/** The one line at the top: what the project is, from its /work page when it has one. */
function About({ region }: { region: string }) {
  const project = findProject(region)
  if (region === 'unnamed') return <p className="text-base text-content-secondary">projects that aren't public yet. only their days are shown.</p>
  if (!project) return null
  return (
    <p className="text-base text-content-secondary">
      {project.description}{' '}
      <Link to={projectPath(project.slug)} className="whitespace-nowrap text-content underline underline-offset-2">more</Link>
    </p>
  )
}

function DayChanges({ day, story }: { day: StoryDay; story: Story }) {
  const titled = day.changes.filter((c) => c.title)
  const milestones = story.milestones.filter((m) => m.n >= day.firstNumber && m.n < day.firstNumber + day.changes.length)
  return (
    <>
      {milestones.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">{milestones.map((m) => <span key={m.n} className={BADGE}>★ {milestoneLabel(m.n)}</span>)}</div>
      )}
      {titled.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-sm text-content-secondary">
          {titled.map((c, i) => <li key={i} className="before:mr-2 before:content-['–']">{c.title}</li>)}
        </ul>
      )}
      {titled.length < day.changes.length && titled.length > 0 && <p className="text-xs text-content-muted">+ {plural(day.changes.length - titled.length, 'more change')}</p>}
    </>
  )
}

function Facts({ story }: { story: Story }) {
  const facts: [string, string][] = [
    ['first ship', shortDay(story.first)],
    ['best run', story.bestRun.days > 1 ? `${story.bestRun.days} days, ${spanLabel(story.bestRun)}` : '1 day'],
    ['busiest day', `${story.busiest.changes} on ${shortDay(story.busiest.day)}`],
    ['longest quiet', story.longestQuiet ? `${story.longestQuiet.days} days, ${spanLabel(story.longestQuiet)}` : 'never'],
  ]
  return (
    <dl className="grid grid-cols-2 gap-2">
      {facts.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-border px-3 py-2">
          <dt className="text-xs text-content-muted">{label}</dt>
          <dd className="text-sm font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A: one timeline, newest first, with streaks drawn as a solid rail and quiet spells as gaps. */
function Timeline({ story }: { story: Story }) {
  const days = [...story.days].reverse()
  const inRun = new Set(story.runs.flatMap((r) => story.days.filter((d) => d.day >= r.start && d.day <= r.end).map((d) => d.day)))
  return (
    <ol className="relative">
      {days.map((day, i) => {
        const older = days[i + 1]
        const gap = older ? daySerial(day.day) - daySerial(older.day) - 1 : 0
        const run = story.runs.find((r) => r.end === day.day)
        return (
          <li key={day.day}>
            <div className="grid grid-cols-[1.5rem_1fr] gap-x-3">
              <div className="flex flex-col items-center">
                <span className={`mt-1.5 h-3 w-3 flex-none rounded-full ${inRun.has(day.day) ? 'bg-accent' : 'border-2 border-content-muted bg-surface'}`} />
                {older && <span className={`w-1 flex-1 ${gap === 0 ? 'bg-accent' : 'bg-border'}`} />}
              </div>
              <div className="pb-4">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-bold">{shortDay(day.day)}</span>
                  <span className="text-sm text-content-muted">{plural(day.changes.length, 'change')}</span>
                  {run && <span className="text-xs font-bold text-content-secondary">{run.days}-day streak</span>}
                </p>
                <DayChanges day={day} story={story} />
              </div>
            </div>
            {gap >= QUIET_DAYS && (
              <div className="grid grid-cols-[1.5rem_1fr] gap-x-3">
                <div className="flex justify-center"><span className="h-10 border-l-2 border-dashed border-content-muted" /></div>
                <p className="self-center pb-1 text-sm italic text-content-muted">quiet for {gap} days</p>
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** B: the history as a street: one building per day, a floor per change, empty lots for quiet days. */
function Skyline({ story }: { story: Story }) {
  const [picked, setPicked] = useState(story.last)
  const start = daySerial(story.first)
  const cols = story.spanDays
  const W = 12
  const floors = Math.max(story.busiest.changes, 4)
  const F = 8
  const H = floors * F + 26
  const byDay = new Map(story.days.map((d) => [d.day, d]))
  const milestoneDays = new Map(story.milestones.map((m) => [m.day, m]))
  const pickedDay = byDay.get(picked) ?? story.days[story.days.length - 1]
  let total = 0
  const growth = Array.from({ length: cols }, (_, i) => (total += byDay.get(dayFromSerial(start + i))?.changes.length ?? 0))
  const ground = H - 10
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border bg-surface-secondary px-2 pt-2">
        <svg viewBox={`0 0 ${cols * W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${story.changes} changes over ${story.spanDays} days`}>
          <polyline points={growth.map((g, i) => `${i * W + W / 2},${ground - (g / story.changes) * (ground - 12)}`).join(' ')} className="fill-none stroke-content-muted" strokeWidth={1} strokeDasharray="2 2" />
          {Array.from({ length: cols }, (_, i) => {
            const day = dayFromSerial(start + i)
            const d = byDay.get(day)
            const x = i * W
            if (!d) return <rect key={day} x={x + 4} y={ground - 2} width={W - 8} height={2} className="fill-border" />
            const h = d.changes.length * F
            const m = milestoneDays.get(day)
            const isPicked = d.day === pickedDay.day
            return (
              <g key={day} onClick={() => setPicked(day)} className="cursor-pointer">
                <rect x={x} y={0} width={W} height={H} className="fill-transparent" />
                <rect x={x + 1} y={ground - h} width={W - 2} height={h} rx={1} className={isPicked ? 'fill-accent' : 'fill-content'} />
                {Array.from({ length: d.changes.length }, (_, f) => (
                  <rect key={f} x={x + 3.5} y={ground - h + f * F + 3} width={W - 7} height={2} className={isPicked ? 'fill-on-accent' : 'fill-surface'} opacity={0.7} />
                ))}
                {m && (
                  <g>
                    <line x1={x + W / 2} x2={x + W / 2} y1={ground - h} y2={ground - h - 10} className="stroke-content" strokeWidth={1} />
                    <path d={`M${x + W / 2} ${ground - h - 10}h6l-2 2.5 2 2.5h-6z`} className="fill-accent" />
                  </g>
                )}
              </g>
            )
          })}
          <rect x={0} y={ground} width={cols * W} height={1.5} className="fill-content" />
        </svg>
        <div className="flex justify-between py-1 text-xs text-content-muted"><span>{shortDay(story.first)}</span><span>{shortDay(story.last)}</span></div>
      </div>
      <p className="text-xs text-content-muted">one building per day, one floor per change. flags mark milestones; the dotted line is the running total. tap a building.</p>
      <div className="rounded-lg border border-border p-3">
        <p className="flex items-baseline gap-2"><span className="font-bold">{shortDay(pickedDay.day)}</span><span className="text-sm text-content-muted">{plural(pickedDay.changes.length, 'change')} · change {pickedDay.firstNumber}{pickedDay.changes.length > 1 ? `–${pickedDay.firstNumber + pickedDay.changes.length - 1}` : ''} of {story.changes}</span></p>
        <DayChanges day={pickedDay} story={story} />
      </div>
      <ul className="space-y-1 text-sm">
        {story.milestones.map((m) => (
          <li key={m.n} className="flex gap-2"><span className="w-24 flex-none text-content-muted">{shortDay(m.day)}</span><span><b>{milestoneLabel(m.n)}</b>{m.title && <span className="text-content-secondary">: {m.title}</span>}</span></li>
        ))}
      </ul>
    </div>
  )
}

function narrative(story: Story): string {
  const parts = [`first shipped on ${shortDay(story.first)}.`]
  if (story.changes > 1) parts.push(`since then, ${plural(story.changes, 'change')} on ${story.activeDays} of ${story.spanDays} days.`)
  if (story.bestRun.days > 1) parts.push(`best run: ${story.bestRun.days} days in a row (${spanLabel(story.bestRun)}).`)
  if (story.longestQuiet) parts.push(`longest quiet spell: ${story.longestQuiet.days} days (${spanLabel(story.longestQuiet)}).`)
  if (story.chapters.length > 1) parts.push(`it came back ${story.chapters.length - 1 === 1 ? 'once' : `${story.chapters.length - 1} times`} after a break.`)
  return parts.join(' ')
}

/** C: a calendar to see the rhythm, then the history in chapters split by quiet spells. */
function Chapters({ story }: { story: Story }) {
  const byDay = new Map(story.days.map((d) => [d.day, d.changes.length]))
  const first = daySerial(story.first)
  const monday = first - ((new Date(story.first).getUTCDay() + 6) % 7)
  const weeks = Math.ceil((daySerial(story.last) - monday + 1) / 7)
  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed">{narrative(story)}</p>
      <div className="flex max-w-md gap-1" aria-hidden="true">
        {Array.from({ length: weeks }, (_, w) => (
          <div key={w} className="flex max-w-8 flex-1 flex-col gap-1">
            {Array.from({ length: 7 }, (_, d) => {
              const serial = monday + w * 7 + d
              const n = byDay.get(dayFromSerial(serial)) ?? 0
              const out = serial < first || serial > daySerial(story.last)
              return <span key={d} className={`aspect-square w-full rounded-sm ${out ? '' : n ? 'bg-accent' : 'bg-surface-secondary'}`} style={n ? { opacity: 0.35 + 0.65 * Math.min(1, n / Math.max(3, story.busiest.changes)) } : undefined} />
            })}
          </div>
        ))}
      </div>
      <p className="-mt-3 text-xs text-content-muted">{shortDay(story.first)} to {shortDay(story.last)}, one square per day, a week per column. darker means more changes.</p>
      <ol className="space-y-4">
        {[...story.chapters].reverse().map((chapter, i, list) => {
          const n = list.length - i
          const before = story.chapters[n - 2]
          const rest = before ? daySerial(chapter.start) - daySerial(before.end) - 1 : 0
          return (
            <li key={chapter.start} className="rounded-xl border border-border p-4">
              <p className="text-xs font-bold text-content-muted">chapter {n}{i === 0 && n > 1 ? ' · latest' : ''}</p>
              <h3 className="text-lg font-bold">{n === 1 ? 'the start' : `back after ${rest} quiet days`}</h3>
              <p className="text-sm text-content-secondary">{spanLabel(chapter)} · {plural(chapter.changes, 'change')} on {plural(chapter.activeDays.length, 'day')}</p>
              <ol className="mt-2 space-y-2 border-l-2 border-border pl-3">
                {[...chapter.activeDays].reverse().map((day) => (
                  <li key={day.day}>
                    <p className="text-sm"><b>{shortDay(day.day)}</b> <span className="text-content-muted">{plural(day.changes.length, 'change')}</span></p>
                    <DayChanges day={day} story={story} />
                  </li>
                ))}
              </ol>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function ProjectStory({ region, changes, variant }: Props) {
  const story = storyOf(changes)
  if (!story) return null
  if (variant === 'list') {
    return (
      <ol className="mx-auto max-w-2xl px-4 pb-10">
        {[...changes].reverse().map((c, i) => <li key={i} className="border-b border-border py-3 text-sm">{shortDay(c.day)}</li>)}
      </ol>
    )
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-10 pt-4">
      <About region={region} />
      {variant === 'timeline' && <><Facts story={story} /><Timeline story={story} /></>}
      {variant === 'skyline' && <Skyline story={story} />}
      {variant === 'chapters' && <Chapters story={story} />}
    </div>
  )
}
