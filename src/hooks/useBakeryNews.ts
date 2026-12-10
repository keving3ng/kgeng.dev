import { useEffect, useRef, useState } from 'react'
import type { Bakery } from '../lib/bakery/bakery'
import { readNews, type BakeryNews } from '../lib/bakery/live'
import { describeNews } from '../lib/bakery/wording'
import type { BullpenSnapshot } from '../types/bullpen'
import { useBullpenSnapshot } from './useBullpenSnapshot'

export interface BakeryNewsState {
  /** One line, in words. */
  line: string
  /** Null until the feed and the bakery are both in. */
  news: BakeryNews | null
  snapshot: BullpenSnapshot | null
}

/** Tells the bakery what the real agents are up to. Returns the same in words. */
export function useBakeryNews(bakery: Bakery | null): BakeryNewsState {
  const { data, loading, checkedAt } = useBullpenSnapshot()
  const previous = useRef<BullpenSnapshot | null>(null)
  const [status, setStatus] = useState<BakeryNewsState>({ line: 'checking who’s in.', news: null, snapshot: null })
  const snapshot = data?.snapshot ?? null

  useEffect(() => {
    if (loading || !bakery) return
    const news = readNews(snapshot, previous.current, Date.now())
    previous.current = snapshot
    bakery.setNews(news)
    setStatus({ line: describeNews(news, snapshot), news, snapshot })
  }, [bakery, snapshot, loading, checkedAt])

  return status
}
