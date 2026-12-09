import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import Bakery from './bakery/Bakery'
import HiddenTerminal from './HiddenTerminal'
import LivingSkin from './LivingSkin'
import { paths } from '../config/paths'
import { sceneForPath, type SceneId } from '../config/scenes'
import { createPageBody, PageContext } from '../contexts/PageContext'
import { usePageScroll } from '../hooks/usePageScroll'
import { useStill } from '../hooks/useStill'
import type { BakeryView } from '../lib/bakery/bakery'
import { startLetters } from '../lib/living/letters'

interface LayoutProps {
  children: ReactNode
}

const bakeryViews: Partial<Record<string, BakeryView>> = { [paths.home]: 'window', [paths.bakery]: 'building' }
/** Pages that cover the whole wall: its moving skin and letters would only cost a phone time (SITE-55). */
const wallCovered = new Set<string>([paths.world])

/** The wall, and the living page panel everything is read on. */
function Layout({ children }: LayoutProps) {
  const { pathname } = useLocation()
  const wallRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLElement>(null)
  const [sceneOverride, setScene] = useState<SceneId | null>(null)
  const still = useStill()
  const [body] = useState(createPageBody)
  const page = useMemo(() => ({ scrollerRef, body, setScene, still }), [body, still])

  const scene = sceneOverride ?? sceneForPath(pathname)
  const bakeryView = bakeryViews[pathname]
  const covered = wallCovered.has(pathname)

  usePageScroll(scrollerRef)

  useEffect(() => {
    if (still || covered || !scrollerRef.current) return
    const letters = startLetters(scrollerRef.current)
    body.letters = letters
    return () => {
      letters.stop()
      body.letters = null
    }
  }, [still, covered, body])

  return (
    <PageContext.Provider value={page}>
      <div ref={wallRef} className="wall" data-scene={scene} data-bakery={bakeryView}>
        {!covered && <LivingSkin wallRef={wallRef} panelRef={scrollerRef} still={still} />}
        <main ref={scrollerRef} tabIndex={-1} className="page-panel">
          <div className="page-content">{children}</div>
        </main>
        {bakeryView && <Bakery wallRef={wallRef} view={bakeryView} scene={scene} />}
        <HiddenTerminal />
      </div>
    </PageContext.Provider>
  )
}

export default Layout
