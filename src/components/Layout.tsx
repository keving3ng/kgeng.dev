import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import HiddenTerminal from './HiddenTerminal'
import LivingSkin from './LivingSkin'
import { sceneForPath, type SceneId } from '../config/scenes'
import { PageContext } from '../contexts/PageContext'
import { usePageScroll } from '../hooks/usePageScroll'
import { useStill } from '../hooks/useStill'
import { startLetters } from '../lib/living/letters'

interface LayoutProps {
  children: ReactNode
}

/** The wall, and the living page panel everything is read on. */
function Layout({ children }: LayoutProps) {
  const { pathname } = useLocation()
  const wallRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLElement>(null)
  const [sceneOverride, setScene] = useState<SceneId | null>(null)
  const [still, setStill] = useStill()
  const page = useMemo(() => ({ scrollerRef, setScene, still, setStill }), [still, setStill])

  usePageScroll(scrollerRef)

  useEffect(() => {
    if (still || !scrollerRef.current) return
    return startLetters(scrollerRef.current)
  }, [still])

  return (
    <PageContext.Provider value={page}>
      <div ref={wallRef} className="wall" data-scene={sceneOverride ?? sceneForPath(pathname)}>
        <LivingSkin wallRef={wallRef} panelRef={scrollerRef} still={still} />
        <main ref={scrollerRef} tabIndex={-1} className="page-panel">
          <div className="page-content">{children}</div>
        </main>
        <HiddenTerminal />
      </div>
    </PageContext.Provider>
  )
}

export default Layout
