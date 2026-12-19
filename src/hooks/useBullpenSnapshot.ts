import { useEffect, useState } from 'react'
import type { BullpenSnapshotResponse } from '../types/bullpen'
import { getBullpenSnapshot } from '../services/bullpen'

const SNAPSHOT_REFRESH_MS = 60_000

export function useBullpenSnapshot(): { data: BullpenSnapshotResponse | null; loading: boolean; error: string | null; checkedAt: number } {
  const [data, setData] = useState<BullpenSnapshotResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [checkedAt, setCheckedAt] = useState(0)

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
          if (cancelled) return
          setLoading(false)
          setCheckedAt(Date.now())
        })
    }

    load()
    const interval = window.setInterval(load, SNAPSHOT_REFRESH_MS)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [])

  return { data, loading, error, checkedAt }
}
