import { describe, expect, it } from 'vitest'
import type { BullpenProject, BullpenSnapshot } from '../../types/bullpen'
import { readNews } from './live'

const NOW = Date.parse('2026-12-08T12:00:00Z')
const minutesAgo = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString()

const project = (key: string, shippedMinutesAgo: number | null, running = false): BullpenProject => ({
  key, label: key, ready: 0, running, last_shipped_at: shippedMinutesAgo === null ? null : minutesAgo(shippedMinutesAgo),
})
const snapshot = (minutes: number, projects: BullpenProject[]): BullpenSnapshot => ({
  version: 1,
  generated_at: minutesAgo(minutes),
  agents: [
    { id: 'coord-1', role: 'coordinator', state: 'working', project: 'overpour', since: minutesAgo(9) },
    { id: 'coord-2', role: 'coordinator', state: 'idle', project: 'matchamap', since: minutesAgo(9) },
  ],
  projects,
  totals: { shipped_24h: 0, runs_24h: 0, triaged_24h: 0 },
})

describe('readNews', () => {
  it.each([['missing', null], ['two hours old', snapshot(120, [])]])('closes the bakery when the feed is %s', (_name, feed) => {
    expect(readNews(feed, null, NOW)).toEqual({ open: false, working: new Set(), shipped: [] })
  })

  it('puts only working agents and running projects to work, and never kwant', () => {
    const feed = snapshot(5, [project('kegrun', null, true), project('kwant', 6, true), project('vivoot', null)])
    expect(readNews(feed, null, NOW)).toEqual({ open: true, working: new Set(['overpour', 'kegrun']), shipped: [] })
  })

  it('sends out only what shipped since the last snapshot', () => {
    const feed = snapshot(5, [project('vivoot', 20), project('kegrun', 50)])
    expect(readNews(feed, null, NOW).shipped).toEqual(['vivoot'])
    expect(readNews(feed, snapshot(60, []), NOW).shipped).toEqual(['vivoot', 'kegrun'])
    expect(readNews(feed, feed, NOW).shipped).toEqual([])
  })
})
