import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import BakeryBar from './BakeryBar'
import BakeryCard, { type CardContent } from './BakeryCard'
import { CARD_PARAM, cardFromParam, cardToParam } from './cardParam'
import { paths } from '../../config/paths'
import { canGoBack } from '../../lib/canGoBack'
import type { SceneId } from '../../config/scenes'
import { useBakery } from '../../hooks/useBakery'
import { useBakeryNews } from '../../hooks/useBakeryNews'
import type { BakeryView } from '../../lib/bakery/bakery'
import { windowLabel } from '../../lib/bakery/rooms'
import { windowScene } from '../../lib/bakery/scenes'

interface BakeryProps {
  wallRef: RefObject<HTMLElement>
  view: BakeryView
  scene: SceneId
}

/** A window into the bakery on the homepage, and the whole building on its own page. The page works without it. */
export default function Bakery({ wallRef, view, scene }: BakeryProps) {
  const navigate = useNavigate()
  const stage = useRef<HTMLDivElement>(null)
  const back = useRef<SVGSVGElement>(null)
  const front = useRef<SVGSVGElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const refs = useMemo(() => ({ stage, back, front, bubble }), [])
  const [searchParams, setSearchParams] = useSearchParams()
  const isBuilding = view === 'building'
  const card = isBuilding ? cardFromParam(searchParams.get(CARD_PARAM)) : null
  const setCard = (next: CardContent | null): void => {
    setSearchParams(next ? { [CARD_PARAM]: cardToParam(next) } : {}, { replace: true })
  }

  const bakery = useBakery(refs, wallRef, view, scene, {
    onPick: (target) => (isBuilding ? setCard(target) : navigate(paths.bakery)),
  })
  const news = useBakeryNews(bakery)
  const goBack = useCallback((): void => (canGoBack() ? navigate(-1) : navigate(paths.home)), [navigate])

  const cardKey = card ? cardToParam(card) : null
  useEffect(() => {
    const target = cardFromParam(cardKey)
    bakery?.lookAt(target && target.kind !== 'staff' ? target : null)
  }, [bakery, cardKey])

  useEffect(() => {
    if (!isBuilding) return
    const onEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      if (cardKey) setSearchParams({}, { replace: true })
      else goBack()
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [isBuilding, cardKey, goBack, setSearchParams])

  return (
    <aside aria-label="the bakery" className="bakery">
      <div ref={stage} aria-hidden="true" className="bakery-stage">
        <svg ref={back} className="bakery-layer" />
        <svg ref={front} className="bakery-layer pointer-events-none" />
        <div ref={bubble} hidden className="speech" />
        {!isBuilding && <p className="bakery-window-label">{windowLabel(windowScene(scene, news.news?.working ?? new Set()).room)}</p>}
      </div>
      {isBuilding ? (
        <BakeryBar status={news.line} onBack={goBack} onStaff={() => setCard({ kind: 'staff' })} />
      ) : (
        <div className="bakery-strip">
          <Link to={paths.bakery} className="button">see the whole bakery</Link>
          <p className="bakery-news">{news.line}</p>
        </div>
      )}
      {isBuilding && card && <BakeryCard content={card} live={{ bakery, news: news.news, snapshot: news.snapshot }} onPick={setCard} onClose={() => setCard(null)} />}
    </aside>
  )
}
