import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import BakeryBar from './BakeryBar'
import BakeryCard, { type CardContent } from './BakeryCard'
import { paths } from '../../config/paths'
import type { SceneId } from '../../config/scenes'
import { useBakery } from '../../hooks/useBakery'
import { useBakeryNews } from '../../hooks/useBakeryNews'
import { useReplay } from '../../hooks/useReplay'
import type { BakeryView } from '../../lib/bakery/bakery'

interface BakeryProps {
  wallRef: RefObject<HTMLElement>
  view: BakeryView
  scene: SceneId
}

/** React Router's key for the first page of a visit: there is nothing to go back to. */
const FIRST_PAGE_KEY = 'default'

/** A window into the bakery on the homepage, and the whole building on its own page. The page works without it. */
export default function Bakery({ wallRef, view, scene }: BakeryProps) {
  const navigate = useNavigate()
  const { key } = useLocation()
  const stage = useRef<HTMLDivElement>(null)
  const back = useRef<SVGSVGElement>(null)
  const front = useRef<SVGSVGElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const refs = useMemo(() => ({ stage, back, front, bubble }), [])
  const [card, setCard] = useState<CardContent | null>(null)
  const replay = useReplay()
  const isBuilding = view === 'building'

  const bakery = useBakery(refs, wallRef, view, scene, {
    onPick: (target) => (isBuilding ? setCard(target) : navigate(paths.bakery)),
    onReplayBeat: replay.onBeat,
    onReplayEnd: replay.onEnd,
  })
  const news = useBakeryNews(bakery)
  const { stop: stopReplay } = replay
  const goBack = (): void => (key === FIRST_PAGE_KEY ? navigate(paths.home) : navigate(-1))

  useEffect(() => {
    setCard(null)
    stopReplay(null)
  }, [view, stopReplay])

  useEffect(() => bakery?.lookAt(card && card.kind !== 'staff' ? card : null), [bakery, card])

  useEffect(() => {
    if (!isBuilding) return
    const onEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      if (card) setCard(null)
      else if (key === FIRST_PAGE_KEY) navigate(paths.home)
      else navigate(-1)
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [isBuilding, card, key, navigate])

  return (
    <aside aria-label="the bakery" className="bakery">
      <div ref={stage} aria-hidden="true" className="bakery-stage">
        <svg ref={back} className="bakery-layer" />
        <svg ref={front} className="bakery-layer pointer-events-none" />
        <div ref={bubble} hidden className="speech" />
      </div>
      {isBuilding ? (
        <BakeryBar
          status={replay.caption ?? news}
          playing={replay.playing}
          dayLabel={replay.dayLabel}
          onBack={goBack}
          onStaff={() => setCard({ kind: 'staff' })}
          onPlay={(id) => {
            setCard(null)
            replay.play(bakery, id)
          }}
          onStop={() => replay.stop(bakery)}
        />
      ) : (
        <div className="bakery-strip">
          <Link to={paths.bakery} className="button">see the whole bakery</Link>
          <p className="bakery-news">{news}</p>
        </div>
      )}
      {isBuilding && card && <BakeryCard content={card} onPick={setCard} onClose={() => setCard(null)} />}
    </aside>
  )
}
