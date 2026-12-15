import { paths } from '../config/paths'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
/** Pages that change at once: /world starts its 3D engine as it opens and must not wait or jank (SITE-55). */
const instant = new Set<string>([paths.world])

/** What a page turn needs from the browser: `document`, or a stand-in in tests. */
export interface TurnDocument {
  documentElement: { dataset: DOMStringMap }
  defaultView: { matchMedia(query: string): { matches: boolean } } | null
  startViewTransition?: (update: () => void) => Pick<ViewTransition, 'finished' | 'ready' | 'skipTransition'>
}

let turns = 0
let active: Pick<ViewTransition, 'skipTransition'> | null = null

/** Only a move to another page fades: a new ?card= or #anchor on the same page changes at once. */
function animates(from: string, to: string): boolean {
  return from !== to && !instant.has(from) && !instant.has(to)
}

/**
 * Shows `update` (which must change the DOM synchronously) as a short fade of the page panel, using the
 * browser's View Transitions API. Without the API, with reduced motion, or for /world, it changes at once.
 * While a turn runs, `<html data-page-turn>` lets the panel's edges glide to their new place (index.css).
 */
export function turnPage(update: () => void, from: string, to: string, doc: TurnDocument = document): void {
  const still = doc.defaultView?.matchMedia(REDUCED_MOTION).matches ?? true
  if (!doc.startViewTransition || still || !animates(from, to)) {
    active?.skipTransition()
    update()
    return
  }
  const turn = ++turns
  const root = doc.documentElement
  root.dataset.pageTurn = ''
  // A turn started while another runs skips the old one; the newest page always wins.
  const transition = doc.startViewTransition(update)
  active = transition
  const done = (): void => {
    if (turn !== turns) return
    delete root.dataset.pageTurn
    active = null
  }
  transition.finished.then(done, done)
  // Rejects when skipped by a quicker click: expected, not an error.
  transition.ready.catch(() => {})
}
