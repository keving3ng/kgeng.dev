import { useEffect, useState } from 'react'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/** Whether the page should hold still. Starts from, and follows, the visitor's system setting. */
export function useStill(): [still: boolean, setStill: (still: boolean) => void] {
  const [still, setStill] = useState(() => window.matchMedia(REDUCED_MOTION).matches)

  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION)
    const follow = (): void => setStill(query.matches)
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [])

  return [still, setStill]
}
