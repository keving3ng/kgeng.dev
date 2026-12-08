import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import HiddenTerminal from './HiddenTerminal'
import { sceneForPath, type SceneId } from '../config/scenes'
import { PageContext } from '../contexts/PageContext'
import { usePageScroll } from '../hooks/usePageScroll'

interface LayoutProps {
  children: ReactNode
}

/** The wall, and the page panel everything is read on. */
function Layout({ children }: LayoutProps) {
  const { pathname } = useLocation()
  const scrollerRef = useRef<HTMLElement>(null)
  const [sceneOverride, setScene] = useState<SceneId | null>(null)
  const page = useMemo(() => ({ scrollerRef, setScene }), [])

  usePageScroll(scrollerRef)

  return (
    <PageContext.Provider value={page}>
      <div className="wall" data-scene={sceneOverride ?? sceneForPath(pathname)}>
        <main ref={scrollerRef} tabIndex={-1} className="page-panel">
          <div className="page-content">{children}</div>
        </main>
        <HiddenTerminal />
      </div>
    </PageContext.Provider>
  )
}

export default Layout
