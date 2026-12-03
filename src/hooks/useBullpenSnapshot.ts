import { useEffect, useState } from 'react'
import type { BullpenSnapshotResponse } from '../types/bullpen'
import { getBullpenSnapshot } from '../services/bullpen'

/** How often the open /bullpen page re-reads the snapshot. */
const SNAPSHOT_REFRESH_MS = 60_000

/**
 * Latest public Bullpen snapshot. A failed fetch is reported as `error` and leaves the last good
 * snapshot in place; the page shows the placeholder when there has never been one.
 */
export function useBullpenSnapshot(): { data: BullpenSnapshotResponse | null; loading: boolean; error: string | null } {
  const [data, setData] = useState<BullpenSnapshotResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    const load = (): void => {
      getBullpenSnapshot()
        .then((next) => {
          if (cancelled) return
          setData(next)
          setError(null)
        })
        .catch((err: unknown) => {
          if (cancelled) return
          setError(err instanceof Error ? err.message : 'Failed to fetch bullpen snapshot')
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }

    load()
    const interval = window.setInterval(load, SNAPSHOT_REFRESH_MS)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [])

  return { data, loading, error }
}
