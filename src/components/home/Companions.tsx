import { useEffect, useRef } from 'react'
import { usePage } from '../../contexts/PageContext'

export default function Companions() {
  const { scrollerRef, body, still } = usePage()
  const svgRef = useRef<SVGSVGElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    let stop = (): void => {}

    const start = async (): Promise<void> => {
      const { startCompanions } = await import('../../lib/companions/companions')
      const [panel, svg, bubble] = [scrollerRef.current, svgRef.current, bubbleRef.current]
      if (cancelled || !panel || !svg || !bubble) return
      stop = startCompanions({ panel, svg, bubble, body }, still)
    }

    start().catch((err: unknown) => console.error('kevin and leon could not come', err))
    return () => {
      cancelled = true
      stop()
    }
  }, [scrollerRef, body, still])

  return (
    <div aria-hidden="true" className="companions">
      <svg ref={svgRef} />
      <div ref={bubbleRef} hidden className="speech" />
    </div>
  )
}
