import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import { ProjectStory } from '../components/world/ProjectStory'
import { toEngineData } from '../lib/outputWorld/engineData'
import type { PublicWorld } from '../lib/outputWorld/publicWorld'
import { UNNAMED_REGION } from '../lib/outputWorld/engineData'
import { STORY_VARIANTS, type StoryChange, type StoryVariant } from '../lib/outputWorld/story'
import { canCreateWebgl2, mightRunWorld } from '../lib/outputWorld/webgl'
import { paths } from '../config/paths'
import { getOutputWorld } from '../services/outputWorld'
import type { WorldHandle } from '../world3d/mount'
import { openingHeadline } from '../world3d/headline'

// Fetched by mountWorld once the header is on screen. Not earlier: on a phone connection the engine and
// the 1 MB of models would share the line with the tile data and hold back the header's first paint (SITE-55).
const MODEL_URLS = { models: '/world/models.bin', index: '/world/models.json', atlas: '/world/atlas.png' }

/** Resolves just after the next paint, so the header shows before the 3D downloads start (SITE-55). */
const afterNextPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))

type Status = 'loading' | 'ready' | 'unsupported' | 'empty' | 'error'

const PANEL = 'rounded-xl border border-content-muted bg-surface shadow-lg'
const ROUND_BUTTON = `${PANEL} grid place-items-center text-content`

function projectCounts(world: PublicWorld): [string, number][] {
  const counts = new Map<string, number>()
  for (const tile of world.tiles) counts.set(tile.project ?? 'unnamed', (counts.get(tile.project ?? 'unnamed') ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])
}

/** Plain numbers for browsers that cannot draw the world. */
function NumbersOnly({ world }: { world: PublicWorld }) {
  return (
    <main className="mx-auto max-w-md space-y-4 p-4 font-mono text-sm">
      <Link to={paths.bullpen} className="text-content-muted hover:text-content">bullpen</Link>
      <dl className="space-y-1">
        <div className="flex justify-between"><dt>changes shipped</dt><dd>{world.totals.changes}</dd></div>
        <div className="flex justify-between"><dt>current streak</dt><dd>{world.streaks.current} days</dd></div>
        <div className="flex justify-between"><dt>best streak</dt><dd>{world.streaks.best} days</dd></div>
      </dl>
      <ul className="space-y-1">
        {projectCounts(world).map(([name, count]) => (
          <li key={name} className="flex justify-between"><span>{name}</span><span>{count}</span></li>
        ))}
      </ul>
    </main>
  )
}

/** A region's changes in replay order (day, then placement), as far as the replay has shown them. */
function regionChanges(world: PublicWorld, region: string, count: number): StoryChange[] {
  const project = region === UNNAMED_REGION ? null : region
  return world.tiles
    .filter((tile) => tile.project === project)
    .sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id)
    .slice(0, count)
    .map((tile) => ({ day: tile.day, title: tile.title?.toLowerCase() ?? null }))
}

/** /world: one hex tile per shipped change, grouped by project, with a replay. */
function World() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [world, setWorld] = useState<PublicWorld | null>(null)
  const engineData = useMemo(() => (world ? toEngineData(world) : null), [world])
  // Shown as soon as the tiles arrive, while the 3D world loads; the engine then writes the same text.
  const headline = useMemo(() => (engineData ? openingHeadline(engineData) : null), [engineData])
  // The project panel's design is a prototype choice until Kevin picks one (SITE-67): ?story=timeline|skyline|chapters
  const [searchParams] = useSearchParams()
  const storyParam = searchParams.get('story')
  const variant: StoryVariant = STORY_VARIANTS.find((v) => v === storyParam) ?? 'list'
  const [opened, setOpened] = useState<{ region: string; count: number } | null>(null)
  const [listBox, setListBox] = useState<HTMLDivElement | null>(null)
  const openedChanges = useMemo(() => (world && opened ? regionChanges(world, opened.region, opened.count) : []), [world, opened])

  useEffect(() => {
    let cancelled = false
    getOutputWorld()
      .then((loaded) => {
        if (cancelled) return
        if (!loaded) setStatus('empty')
        else if (!mightRunWorld()) setStatus('unsupported')
        setWorld(loaded)
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const root = rootRef.current
    if (!root || !engineData || !mightRunWorld()) return
    let cancelled = false
    let handle: WorldHandle | null = null
    afterNextPaint()
      .then(() => import('../world3d/mount'))
      .then(({ mountWorld }) => mountWorld(root, { data: engineData, urls: MODEL_URLS, onProject: (region, count) => setOpened({ region, count }) }))
      .then((mounted) => {
        if (cancelled) {
          mounted.destroy()
          return
        }
        handle = mounted
        if (import.meta.env.DEV) (window as unknown as { __world: WorldHandle }).__world = mounted
        setStatus('ready')
      })
      .catch(() => {
        // a browser with WebGL 2 whose GPU is blocked fails here: show it the numbers instead
        if (!cancelled) setStatus(canCreateWebgl2() ? 'error' : 'unsupported')
      })
    return () => {
      cancelled = true
      handle?.destroy()
    }
  }, [engineData])

  if (status === 'unsupported' && world) return <NumbersOnly world={world} />
  if (status === 'empty' || status === 'error') {
    return (
      <main className="mx-auto max-w-md p-4 font-mono text-sm">
        <Link to={paths.bullpen} className="text-content-muted hover:text-content">bullpen</Link>
        <p className="mt-4 text-content-muted">{status === 'empty' ? 'no changes yet' : 'could not load'}</p>
      </main>
    )
  }

  return (
    <div ref={rootRef} className="fixed inset-0 z-50 overflow-hidden bg-surface font-mono text-content">
      <div className="absolute inset-0">
        <canvas data-w="c" role="img" aria-label="hex tiles, one per shipped change, grouped by project" tabIndex={0} className="block h-full w-full cursor-grab touch-none outline-none active:cursor-grabbing" />
        <div data-w="labels" aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />
      </div>
      {status === 'loading' && <p role="status" className="absolute inset-0 grid place-items-center text-content-muted">loading</p>}

      <div data-w="hud" className="pointer-events-none absolute inset-x-0 top-0 p-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-5">
        <div className="pointer-events-auto flex max-w-xl items-stretch gap-2">
          <Link to={paths.bullpen} className={`${PANEL} flex items-center px-3 text-sm text-content-secondary hover:text-content`}>bullpen</Link>
          <button data-w="top" aria-expanded="false" className={`${PANEL} group flex min-h-11 flex-1 items-center gap-3 px-4 text-left text-base font-bold tabular-nums md:text-xl`}>
            <span data-w="date" className="whitespace-nowrap">{headline?.date}</span>
            <span data-w="count" className="ml-auto whitespace-nowrap text-[13px] font-semibold sm:text-sm md:text-base">{headline?.count}</span>
            <svg viewBox="0 0 14 14" aria-hidden="true" className="h-3.5 w-3.5 flex-none fill-none stroke-current stroke-[2.4] group-aria-expanded:rotate-180"><path d="M2 4l5 5 5-5" /></svg>
          </button>
        </div>
        <section data-w="stats" aria-label="totals" hidden className={`${PANEL} pointer-events-auto mt-2 max-w-xl px-4 py-1 text-sm`}>
          <dl className="divide-y divide-border">
            {[['changes shipped', 'total'], ['current streak', 'streak'], ['best streak', 'bestStreak'], ['best day', 'best'], ['last 7 days', 'week']].map(([label, id]) => (
              <div key={id} className="flex justify-between py-2"><dt className="text-content-secondary">{label}</dt><dd data-w={id} className="font-bold tabular-nums" /></div>
            ))}
          </dl>
        </section>
      </div>

      <button data-w="reset" aria-label="reset view" className={`${ROUND_BUTTON} pointer-events-none absolute bottom-40 right-3 h-11 w-11 opacity-0 transition-opacity data-[show]:pointer-events-auto data-[show]:opacity-100 md:right-5`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2"><circle cx="12" cy="12" r="8" /><path d="M12 5v3M12 16v3M5 12h3M16 12h3" /></svg>
      </button>

      <div data-w="foot" className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:items-start md:px-5">
        <section data-w="card" aria-labelledby="world-card-title" hidden className={`${PANEL} pointer-events-auto grid w-full max-w-xl [&[hidden]]:hidden grid-cols-[1fr_auto] gap-x-2 px-4 pb-3 pt-3 md:w-80`}>
          <h2 id="world-card-title" data-w="what" tabIndex={-1} className="text-base font-bold outline-none" />
          <button data-w="close" aria-label="close" className="-mr-2 -mt-1 row-span-2 h-11 w-11 text-2xl leading-none text-content-muted">×</button>
          <p data-w="info" className="text-sm text-content-secondary" />
          <button data-w="all" className="col-span-2 mt-2 flex min-h-11 items-center justify-between rounded-lg bg-content px-3 font-bold text-surface">
            <span data-w="allName" /><span data-w="allCount" className="tabular-nums" />
          </button>
        </section>
        <div data-w="bar" className={`${PANEL} pointer-events-auto grid w-full max-w-3xl grid-cols-[3rem_1fr] items-center gap-3 py-2 pl-2 pr-3`}>
          <button data-w="play" aria-label="play" className="grid h-12 w-12 place-items-center rounded-full bg-content text-surface">
            <svg viewBox="0 0 20 20" aria-hidden="true" className="h-5 w-5 fill-current"><path data-w="playIcon" d="M5 2l13 8-13 8z" /></svg>
          </button>
          <div data-w="track" className="relative h-14 cursor-ew-resize touch-none has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
            <canvas data-w="bars" className="absolute inset-0 h-full w-full" />
            <input data-w="range" type="range" min={0} step={1} aria-label="day" className="pointer-events-none absolute inset-0 m-0 h-full w-full opacity-0" />
          </div>
        </div>
      </div>

      <section data-w="project" aria-labelledby="world-project-name" hidden className="absolute inset-0 z-10 flex flex-col [&[hidden]]:hidden bg-surface pt-[env(safe-area-inset-top)]">
        <div className="flex min-h-14 items-center gap-3 pr-4">
          <button data-w="back" className="m-2 flex min-h-11 items-center gap-2 rounded-lg bg-content px-4 font-bold text-surface">
            <svg viewBox="0 0 14 14" aria-hidden="true" className="h-3.5 w-3.5 fill-none stroke-current stroke-[2.4]"><path d="M9 2L4 7l5 5" /></svg>
            <span>world</span>
          </button>
          <h1 id="world-project-name" data-w="name" className="min-w-0 truncate text-lg font-bold" />
          <span data-w="pcount" className="ml-auto font-bold tabular-nums" />
        </div>
        <div data-w="list" ref={setListBox} className="flex-1 overflow-auto overscroll-contain border-t border-border" />
      </section>
      {listBox && opened && createPortal(<ProjectStory key={`${opened.region}-${opened.count}`} region={opened.region} changes={openedChanges} variant={variant} />, listBox)}
    </div>
  )
}

export default World
