import { createContext, useContext, type RefObject } from 'react'
import type { SceneId } from '../config/scenes'
import type { Hill } from '../lib/living/hill'
import type { Letters } from '../lib/living/letters'
import type { LivingPage } from '../lib/living/livingPage'

export interface PageBody {
  letters: Letters | null
  hill: Hill | null
  skin: LivingPage | null
}

export const createPageBody = (): PageBody => ({ letters: null, hill: null, skin: null })

interface PageContextValue {
  scrollerRef: RefObject<HTMLElement>
  body: PageBody
  setScene: (scene: SceneId | null) => void
  still: boolean
}

export const PageContext = createContext<PageContextValue>({
  scrollerRef: { current: null },
  body: createPageBody(),
  setScene: () => {},
  still: true,
})

export function usePage(): PageContextValue {
  return useContext(PageContext)
}
