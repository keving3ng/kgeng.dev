import { describe, expect, it } from 'vitest'
import type { BullpenSnapshot } from '../types/bullpen'
import { recentlyShipped } from './recentlyShipped'

const project = (key: string, last_shipped_at: string | null): BullpenSnapshot['projects'][number] => ({
  key, label: key, ready: 0, running: false, last_shipped_at,
})

describe('recentlyShipped', () => {
  it('lists the newest ships first, pages or not, and leaves out projects that never shipped', () => {
    const snapshot: BullpenSnapshot = {
      version: 1,
      generated_at: '2026-12-07T12:00:00Z',
      agents: [],
      totals: { shipped_24h: 0, runs_24h: 0, triaged_24h: 0 },
      projects: [
        project('overpour', '2026-12-07T08:00:00Z'),
        project('partiful-api', '2026-12-07T11:30:00Z'),
        project('vivoot', '2026-12-07T11:00:00Z'),
        project('kegrun', null),
        project('matchamap', '2026-12-01T12:00:00Z'),
      ],
    }
    expect(recentlyShipped(snapshot, 2, Date.parse('2026-12-07T12:00:00Z'))).toEqual([
      { key: 'partiful-api', name: 'partiful-api', age: '30m ago' },
      { key: 'vivoot', slug: 'vivoot', name: 'vivoot', age: '1h ago' },
    ])
  })
})
