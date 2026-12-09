import { useEffect, useRef, useState } from 'react'
import type { Bakery } from '../lib/bakery/bakery'
import { readNews } from '../lib/bakery/live'
import { describeNews } from '../lib/bakery/wording'
import type { BullpenSnapshot } from '../types/bullpen'
import { useBullpenSnapshot } from './useBullpenSnapshot'

/** Tells the bakery what the real agents are up to. Returns the same in words. */
export function useBakeryNews(bakery: Bakery | null): string {
  const { data, loading, checkedAt } = useBullpenSnapshot()
  const previous = useRef<BullpenSnapshot | null>(null)
  const [status, setStatus] = useState('checking who’s in.')
  const snapshot = data?.snapshot ?? null

  useEffect(() => {
    if (loading || !bakery) return
    const news = readNews(snapshot, previous.current, Date.now())
    previous.current = snapshot
    bakery.setNews(news)
    setStatus(describeNews(news, snapshot))
  }, [bakery, snapshot, loading, checkedAt])

  return status
}
