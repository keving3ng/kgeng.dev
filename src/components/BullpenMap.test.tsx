// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import BullpenMap, { STALE_AFTER_MS } from './BullpenMap'
import type { BullpenSnapshot } from '../types/bullpen'

afterEach(() => cleanup())

const NOW = Date.parse('2026-12-03T06:00:00.000Z')
const snapshot: BullpenSnapshot = {
  generatedAt: '2026-12-03T05:58:00.000Z',
  workers: [
    { id: 'leon', name: 'Leon', state: 'working', project: 'kgeng.dev' },
    { id: 'triage', name: 'Triage', state: 'blocked' },
  ],
  today: { ticketsDone: 4, deploys: 2 },
}

describe('BullpenMap', () => {
  it('shows a placeholder, not an error, before the first snapshot', () => {
    render(<BullpenMap snapshot={null} receivedAt={null} loading={false} now={NOW} />)
    expect(screen.getByText(/hasn't checked in yet/)).toBeInTheDocument()
  })

  it('renders a desk per worker with state, project and the daily counts', () => {
    render(<BullpenMap snapshot={snapshot} receivedAt="2026-12-03T05:58:00.000Z" loading={false} now={NOW} />)
    expect(screen.getByRole('listitem', { name: 'leon: working' })).toHaveTextContent('kgeng.dev')
    expect(screen.getByRole('listitem', { name: 'triage: blocked' })).toHaveTextContent('—')
    expect(screen.getByText(/4 tickets done · 2 deploys · updated 2m ago/)).toBeInTheDocument()
  })

  it('marks an old snapshot as last seen', () => {
    const receivedAt = new Date(NOW - STALE_AFTER_MS - 60 * 60_000).toISOString()
    render(<BullpenMap snapshot={snapshot} receivedAt={receivedAt} loading={false} now={NOW} />)
    expect(screen.getByText(/last seen 2h ago/)).toBeInTheDocument()
  })
})
