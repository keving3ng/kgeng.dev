import { useEffect } from 'react'
import { homeSections } from '../config/homeSections'
import { usePage } from '../contexts/PageContext'

const READING_LINE_START = 0.25
const READING_LINE_TRAVEL = 0.65

/**
 * Recolours the page to match the homepage section being read.
 * The reading line slides down the screen near the end, so the last sections get a turn too.
 */
export function useSectionScene(): void {
  const { scrollerRef, setScene } = usePage()

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    const update = (): void => {
      const box = scroller.getBoundingClientRect()
      const progress = scroller.scrollTop / Math.max(1, scroller.scrollHeight - scroller.clientHeight)
      const line = box.top + box.height * (READING_LINE_START + READING_LINE_TRAVEL * progress ** 3)
      const passed = homeSections.filter(({ id }) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top
        return top !== undefined && top < line
      })
      setScene(passed[passed.length - 1]?.scene ?? null)
    }

    update()
    scroller.addEventListener('scroll', update, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', update)
      setScene(null)
    }
  }, [scrollerRef, setScene])
}
