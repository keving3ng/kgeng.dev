import { paths } from '../config/paths'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const instant = new Set<string>([paths.world])

export interface TurnDocument {
  documentElement: { dataset: DOMStringMap }
  defaultView: { matchMedia(query: string): { matches: boolean } } | null
  startViewTransition?: (update: () => void) => Pick<ViewTransition, 'finished' | 'ready' | 'skipTransition'>
}

let turns = 0
let active: Pick<ViewTransition, 'skipTransition'> | null = null

function animates(from: string, to: string): boolean {
  return from !== to && !instant.has(from) && !instant.has(to)
}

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
  const transition = doc.startViewTransition(update)
  active = transition
  const done = (): void => {
    if (turn !== turns) return
    delete root.dataset.pageTurn
    active = null
  }
  transition.finished.then(done, done)
  transition.ready.catch(() => {})
}
