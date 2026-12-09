// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import BullpenMap from './BullpenMap'
import { STALE_AFTER_MS } from '../lib/bullpenLayout'
import type { BullpenSnapshot } from '../types/bullpen'

const NOW = Date.parse('2026-12-03T06:32:00Z')
const snapshot: BullpenSnapshot = {
  version: 1,
  generated_at: '2026-12-03T06:30:00Z',
  agents: [
    { id: 'coord-2', role: 'coordinator', state: 'blocked', project: null, since: '2026-12-03T06:00:00Z' },
    { id: 'coord-1', role: 'coordinator', state: 'working', project: 'vivisualizer', since: '2026-12-03T06:20:00Z' },
    { id: 'tess', role: 'triage', state: 'paused', project: null, since: '2026-12-03T05:00:00Z' },
    { id: 'leon', role: 'chief_of_staff', state: 'idle', project: null, since: '2026-12-03T06:00:00Z' },
  ],
  projects: [{ key: 'vivisualizer', label: 'Vivisualizer', ready: 8, running: true, last_shipped_at: '2026-12-03T04:32:00Z' }],
  totals: { shipped_24h: 1, runs_24h: 3, triaged_24h: 25 },
}

describe('BullpenMap', () => {
  it('shows a placeholder, not an error, before the first snapshot', () => {
    render(<BullpenMap snapshot={null} loading={false} now={NOW} />)
    expect(screen.getByText(/hasn't checked in yet/)).toBeInTheDocument()
  })

  it('places desks by id (leon, tess, coordinators by number) with state, role and project label', () => {
    render(<BullpenMap snapshot={snapshot} loading={false} now={NOW} />)
    const desks = screen.getAllByRole('listitem').filter((li) => li.getAttribute('aria-label'))
    expect(desks.map((d) => d.getAttribute('aria-label'))).toEqual([
      'leon: idle', 'tess: paused', 'coord-1: working', 'coord-2: blocked',
    ])
    expect(desks[2]).toHaveTextContent('coordinator, vivisualizer')
    expect(desks[0]).toHaveTextContent('chief of staff')
  })

  it('lists public projects and the 24h totals', () => {
    render(<BullpenMap snapshot={snapshot} loading={false} now={NOW} />)
    const projects = screen.getByRole('list', { name: 'projects' })
    expect(within(projects).getByText(/8 ready · shipped 2h ago/)).toBeInTheDocument()
    expect(screen.getByText(/1 shipped · 3 runs · 25 triaged · updated 2m ago/)).toBeInTheDocument()
  })

  it('marks a snapshot generated over 90 minutes ago as last seen', () => {
    const generated_at = new Date(NOW - STALE_AFTER_MS - 30 * 60_000).toISOString()
    render(<BullpenMap snapshot={{ ...snapshot, generated_at }} loading={false} now={NOW} />)
    expect(screen.getByText(/last seen 2h ago/)).toBeInTheDocument()
  })

  it.each([
    ['no mail field (older bullpen)', undefined, null, false],
    ['nothing delivered today', 0, 'no notes delivered today', false],
    ['notes delivered today', 3, '3 notes delivered to kevin today', true],
  ])('mail room envelopes: %s', (_case, delivered, text, walking) => {
    const mail = delivered === undefined ? undefined : { delivered_today: delivered }
    render(<BullpenMap snapshot={{ ...snapshot, mail }} loading={false} now={NOW} />)
    const group = screen.queryByRole('group', { name: 'mail room' })
    if (text === null) expect(group).toBeNull()
    else expect(group).toHaveTextContent(text)
    expect(screen.queryByTestId('walking-envelope') !== null).toBe(walking)
  })
})
