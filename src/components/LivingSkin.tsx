import { useEffect, useRef, type RefObject } from 'react'
import { usePage } from '../contexts/PageContext'

interface LivingSkinProps {
  wallRef: RefObject<HTMLElement>
  panelRef: RefObject<HTMLElement>
  still: boolean
}

function Eye() {
  return (
    <g data-eye="" className="pointer-events-none">
      <circle r="10" className="fill-eye stroke-pupil" strokeWidth="1.5" />
      <circle r="5" className="fill-pupil" />
    </g>
  )
}

/** The soft body behind the page. Loads after the text; until then (or if it fails) the panel has a plain background. */
export default function LivingSkin({ wallRef, panelRef, still }: LivingSkinProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const { body } = usePage()

  useEffect(() => {
    let cancelled = false
    let stop = (): void => {}

    const start = async (): Promise<void> => {
      const { startLivingPage } = await import('../lib/living/livingPage')
      const [wall, panel, svg] = [wallRef.current, panelRef.current, svgRef.current]
      const flesh = svg?.querySelector<SVGPathElement>('.flesh')
      const rim = svg?.querySelector<SVGPathElement>('.rim')
      if (cancelled || !wall || !panel || !svg || !flesh || !rim) return
      const eyes = Array.from(svg.querySelectorAll<SVGGElement>('[data-eye]'))
      const page = startLivingPage({ wall, panel, flesh, rim, eyes }, still)
      body.skin = page
      stop = () => {
        page.stop()
        body.skin = null
      }
      wall.dataset.alive = still ? 'still' : 'moving'
    }

    start().catch((err: unknown) => console.error('the page could not come to life', err))
    return () => {
      cancelled = true
      stop()
    }
  }, [wallRef, panelRef, still, body])

  return (
    <svg ref={svgRef} aria-hidden="true" className="living-skin">
      <path className="flesh" />
      <path className="rim" />
      <Eye />
      <Eye />
    </svg>
  )
}
