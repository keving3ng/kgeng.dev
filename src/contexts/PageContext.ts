import { createContext, useContext, type RefObject } from 'react'
import type { SceneId } from '../config/scenes'

interface PageContextValue {
  /** The element that scrolls (the document itself never does). */
  scrollerRef: RefObject<HTMLElement>
  /** Overrides the route's scene, e.g. while scrolling the homepage. `null` goes back to the route's own. */
  setScene: (scene: SceneId | null) => void
}

export const PageContext = createContext<PageContextValue>({ scrollerRef: { current: null }, setScene: () => {} })

export function usePage(): PageContextValue {
  return useContext(PageContext)
}
