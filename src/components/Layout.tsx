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

/** The wall, and the living page panel everything is read on. */
function Layout({ children }: LayoutProps) {
  const { pathname } = useLocation()
  const wallRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLElement>(null)
  const [sceneOverride, setScene] = useState<SceneId | null>(null)
  const [still, setStill] = useStill()
  const [body] = useState(createPageBody)
  const page = useMemo(() => ({ scrollerRef, body, setScene, still, setStill }), [body, still, setStill])

  const scene = sceneOverride ?? sceneForPath(pathname)
  const bakeryView = bakeryViews[pathname]

  usePageScroll(scrollerRef)

  useEffect(() => {
    if (still || !scrollerRef.current) return
    const letters = startLetters(scrollerRef.current)
    body.letters = letters
    return () => {
      letters.stop()
      body.letters = null
    }
  }, [still, body])

  return (
    <PageContext.Provider value={page}>
      <div ref={wallRef} className="wall" data-scene={scene} data-bakery={bakeryView}>
        <LivingSkin wallRef={wallRef} panelRef={scrollerRef} still={still} />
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
