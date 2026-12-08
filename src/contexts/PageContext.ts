import { createContext, useContext, type RefObject } from 'react'
import type { SceneId } from '../config/scenes'
import type { Hill } from '../lib/living/hill'
import type { Letters } from '../lib/living/letters'
import type { LivingPage } from '../lib/living/livingPage'

/** The parts of the page that can be walked on, poked and knocked about. Filled in by their owners, null while holding still. */
export interface PageBody {
  letters: Letters | null
  hill: Hill | null
  skin: LivingPage | null
}

export const createPageBody = (): PageBody => ({ letters: null, hill: null, skin: null })

interface PageContextValue {
  /** The element that scrolls (the document itself never does). */
  scrollerRef: RefObject<HTMLElement>
  body: PageBody
  /** Overrides the route's scene, e.g. while scrolling the homepage. `null` goes back to the route's own. */
  setScene: (scene: SceneId | null) => void
  /** True when nothing should move: the visitor's system setting, or the hold still button. */
  still: boolean
  setStill: (still: boolean) => void
}

export const PageContext = createContext<PageContextValue>({
  scrollerRef: { current: null },
  body: createPageBody(),
  setScene: () => {},
  still: true,
  setStill: () => {},
})

export function usePage(): PageContextValue {
  return useContext(PageContext)
}
