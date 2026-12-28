import { useEffect, useState } from 'react'
import type { TileDetail } from '../lib/outputWorld/details'
import { getWorldTileDetail } from '../services/outputWorld'

export type TileDetailState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; detail: TileDetail | null }

export function useWorldTileDetail(token: string, tileId: number): TileDetailState {
  const [state, setState] = useState<TileDetailState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    getWorldTileDetail(token, tileId)
      .then((detail) => {
        if (!cancelled) setState({ status: 'ready', detail })
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: 'error', message: err instanceof Error ? err.message : 'failed to load what shipped' })
      })
    return () => {
      cancelled = true
    }
  }, [token, tileId])

  return state
}
