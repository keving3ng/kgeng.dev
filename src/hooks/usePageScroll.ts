import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/** Browsers only restore document scroll, so the page panel does it here: back returns to the old spot, links start at the top or at their #anchor. */
export function usePageScroll(scrollerRef: RefObject<HTMLElement>): void {
  const { key, hash } = useLocation()
  const navigationType = useNavigationType()
  const positions = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const saved = navigationType === 'POP' ? positions.current.get(key) : undefined
    const anchor = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    if (saved === undefined && anchor) anchor.scrollIntoView()
    else scroller.scrollTop = saved ?? 0
  }, [key, hash, navigationType, scrollerRef])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const remember = (): void => {
      positions.current.set(key, scroller.scrollTop)
    }
    scroller.addEventListener('scroll', remember, { passive: true })
    return () => scroller.removeEventListener('scroll', remember)
  }, [key, scrollerRef])
}
