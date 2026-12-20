import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { usePageTitle } from '../hooks/usePageTitle'
import { getOutputWorld } from '../services/outputWorld'
import { mightRunWorld } from '../lib/outputWorld/webgl'
import World from './World'

vi.mock('../services/outputWorld', () => ({ getOutputWorld: vi.fn() }))
vi.mock('../lib/outputWorld/webgl', () => ({ mightRunWorld: vi.fn(() => false), canCreateWebgl2: () => false }))
vi.mock('../world3d/mount', () => ({ mountWorld: async () => ({ destroy: () => {} }) }))

const world = { tiles: [{ id: 1, project: null, day: '2026-12-01', q: 0, r: 0 }], totals: { changes: 1, days: 1 }, streaks: { current: 1, best: 1 }, updated: null }
const Bullpen = () => (usePageTitle('bullpen'), <p>bullpen page</p>)

function renderWorld(loaded: () => Promise<unknown>, webgl = false) {
  vi.mocked(getOutputWorld).mockImplementation(loaded as never)
  vi.mocked(mightRunWorld).mockReturnValue(webgl)
  render(<MemoryRouter initialEntries={['/world']}><Routes><Route path="/world" element={<World />} /><Route path="/bullpen" element={<Bullpen />} /></Routes></MemoryRouter>)
}

describe('World tab title', () => {
  it.each([
    ['loading', () => new Promise(() => {}), false, 'loading'],
    ['ready', () => Promise.resolve(world), true, null],
    ['empty', () => Promise.resolve(null), false, 'no changes yet'],
    ['unsupported', () => Promise.resolve(world), false, 'changes shipped'],
    ['error', () => Promise.reject(new Error('down')), false, 'could not load'],
  ] as const)('is "world · kevin geng" while %s, and hands over on navigation', async (_status, loaded, webgl, text) => {
    renderWorld(loaded, webgl)
    if (text) await screen.findByText(text)
    else await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    expect(document.title).toBe('world · kevin geng')
    fireEvent.click(screen.getAllByRole('link', { name: 'bullpen' })[0]!)
    await screen.findByText('bullpen page')
    expect(document.title).toBe('bullpen · kevin geng')
  })
})
