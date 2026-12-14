/**
 * The project panel on /world (SITE-67): the project's one line, four facts, then a timeline with streaks.
 * Kevin picked this design (A) of three; see docs/design/world-project-stories/.
 */
import { Link } from 'react-router-dom'
import { findProject } from '../../config/projects'
import { projectPath } from '../../config/paths'
import { daySerial } from '../../lib/outputWorld/stats'
import { QUIET_DAYS, ordinal, plural, shortDay, spanLabel, storyOf, type Story, type StoryChange, type StoryDay } from '../../lib/outputWorld/story'

interface Props {
  region: string
  changes: StoryChange[]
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

/** One timeline, newest first, with streaks drawn as a solid rail and quiet spells as gaps. */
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

export function ProjectStory({ region, changes }: Props) {
  const story = storyOf(changes)
  if (!story) return null
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-10 pt-4">
      <About region={region} />
      <Facts story={story} />
      <Timeline story={story} />
    </div>
  )
}
