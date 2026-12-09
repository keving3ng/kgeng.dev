import { useEffect, useRef, type CSSProperties } from 'react'
import type { CharacterId } from '../../lib/bakery/cast'
import { Figure, figureMarkup, standing } from '../../lib/bakery/figure'

interface PersonProps {
  id: CharacterId
  className: string
  style?: CSSProperties
}

/** One of the staff, standing still. */
export default function Person({ id, className, style }: PersonProps) {
  const groupRef = useRef<SVGGElement>(null)

  useEffect(() => {
    if (!groupRef.current) return
    groupRef.current.innerHTML = figureMarkup(id)
    new Figure(groupRef.current, id).pose(standing())
  }, [id])

  return (
    <svg aria-hidden="true" viewBox="-32 -80 64 84" className={className} style={style}>
      <g ref={groupRef} />
    </svg>
  )
}
