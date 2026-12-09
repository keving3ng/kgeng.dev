import { useEffect, useState } from 'react'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/** Whether the page should hold still: follows the visitor's reduced motion setting. */
export function useStill(): boolean {
  const [still, setStill] = useState(() => window.matchMedia(REDUCED_MOTION).matches)

  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION)
    const follow = (): void => setStill(query.matches)
    query.addEventListener('change', follow)
    return () => query.removeEventListener('change', follow)
  }, [])

  return still
}
