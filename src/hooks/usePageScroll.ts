import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const HOLD_MS = 3000

/** Posts and live lines load late and push the page down: keeps the old spot until they are in, or until the visitor does something. */
function holdScroll(scroller: HTMLElement, position: number): () => void {
  const listeners = new AbortController()
  const { signal } = listeners
  const growing = new ResizeObserver(() => {
    scroller.scrollTop = position
  })
  const release = (): void => {
    growing.disconnect()
    window.clearTimeout(timer)
    listeners.abort()
  }
  const timer = window.setTimeout(release, HOLD_MS)
  Array.from(scroller.children).forEach((child) => growing.observe(child))
  for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(name, release, { signal, passive: true })
  return release
}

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
    if (saved) return holdScroll(scroller, saved)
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
