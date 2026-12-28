import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { usePageTitle } from '../hooks/usePageTitle'
import { getOutputWorld, getWorldTileDetail } from '../services/outputWorld'
import { mightRunWorld } from '../lib/outputWorld/webgl'
import World from './World'

vi.mock('../services/outputWorld', () => ({ getOutputWorld: vi.fn(), getWorldTileDetail: vi.fn() }))
vi.mock('../lib/outputWorld/webgl', () => ({ mightRunWorld: vi.fn(() => false), canCreateWebgl2: () => false }))
const engine = vi.hoisted((): { pick: (ship: number | null) => void } => ({ pick: () => {} }))
vi.mock('../world3d/mount', () => ({
  mountWorld: async (root: HTMLElement, { onPick }: { onPick: (ship: number | null) => void }) => {
    engine.pick = (ship) => {
      root.querySelector<HTMLElement>('[data-w="card"]')!.hidden = ship === null
      onPick(ship)
    }
    return { destroy: () => {} }
  },
}))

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

describe('SITE-46: what shipped, on a tapped tile', () => {
  const twoTiles = { ...world, tiles: [{ id: 7, project: 'overpour', day: '2026-12-02', q: 1, r: 0 }, { id: 9, project: null, day: '2026-12-01', q: 0, r: 0 }] }
  const detail = { ref: 'P-1', project: 'pour', title: 'Faster pours', why: 'so nobody waits', who: 'claude-mac', usage: { claude_cost_usd: 1.5 } }

  async function tap(ship: number, login: boolean) {
    if (login) window.sessionStorage.setItem('kgeng_trips_admin_token', 'admin')
    renderWorld(() => Promise.resolve(twoTiles), true)
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    act(() => engine.pick(ship))
  }

  afterEach(() => {
    window.sessionStorage.clear()
    vi.mocked(getWorldTileDetail).mockReset()
  })

  it('shows Kevin what, why, who and usage for the tile he tapped, and drops it when the card closes', async () => {
    vi.mocked(getWorldTileDetail).mockImplementation(async (_token, id) => (id === 7 ? detail : null))
    await tap(1, true)
    expect(await screen.findByText('faster pours')).toBeInTheDocument()
    for (const text of ['so nobody waits', 'claude-mac', '$1.50 of claude']) expect(screen.getByText(text)).toBeInTheDocument()
    act(() => engine.pick(0))
    expect(await screen.findByText('no details for this change yet')).toBeInTheDocument()
    expect(screen.queryByText('faster pours')).toBeNull()
    act(() => engine.pick(null))
    expect(screen.queryByRole('region', { name: 'only you can see this' })).toBeNull()
  })

  it('asks for nothing and shows nothing private to a visitor', async () => {
    await tap(1, false)
    expect(screen.queryByRole('region', { name: 'only you can see this' })).toBeNull()
    expect(getWorldTileDetail).not.toHaveBeenCalled()
  })

  it('shows a failed load as an error, not as a change without details', async () => {
    vi.mocked(getWorldTileDetail).mockRejectedValue(new Error('invalid passcode'))
    await tap(1, true)
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid passcode')
    expect(screen.queryByText('no details for this change yet')).toBeNull()
  })
})
