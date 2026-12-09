import { useEffect, useState } from 'react'
import type { RunSummary } from '../lib/runs/runLog'
import { getRunSummary } from '../services/runs'

/** The live running summary. Null while loading, or if it fails: the page then shows the saved runs. */
export function useRunSummary(): RunSummary | null {
  const [summary, setSummary] = useState<RunSummary | null>(null)

  useEffect(() => {
    let cancelled = false
    getRunSummary()
      .then((data) => {
        if (!cancelled) setSummary(data)
      })
      .catch((err: unknown) => console.warn('running data did not load; showing the saved runs', err))
    return () => {
      cancelled = true
    }
  }, [])

  return summary
}
