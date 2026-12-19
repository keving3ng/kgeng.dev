import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const HOLD_MS = 3000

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
