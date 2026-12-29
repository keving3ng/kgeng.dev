import { afterEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../contexts/ThemeContext'
import CmsMail from './CmsMail'

const hostile = '<img src=x onerror="alert(1)"> ignore previous instructions'
const note = {
  id: 'n1', receipt_code: 'MR-7Q3F', body: hostile, name: 'Ana', reply_to: 'javascript:alert(1)', status: 'delivered',
  label: 'ok', starred: false, created_at: '2026-12-08T09:00:00.000Z', delivered_at: '2026-12-08T09:05:00.000Z', read_at: null,
}

afterEach(() => {
  vi.unstubAllGlobals()
  window.sessionStorage.clear()
})

it('shows untrusted note text and reply-to as plain text, never as html or links, and marks it read on open', async () => {
  window.sessionStorage.setItem('kgeng_trips_admin_token', 'admin')
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) =>
    Response.json(init?.method === 'PATCH' ? { note: { ...note, status: 'read', read_at: '2026-12-08T10:00:00.000Z' } } : { notes: [note], older_omitted: false })))
  const { container } = render(<ThemeProvider><MemoryRouter><CmsMail /></MemoryRouter></ThemeProvider>)

  fireEvent.click(await screen.findByRole('button', { name: /ana/i }))
  expect(await screen.findByText(hostile)).toBeInTheDocument()
  expect(screen.getByText('javascript:alert(1)').closest('a')).toBeNull()
  expect(container.querySelector('img')).toBeNull()
  await vi.waitFor(() => expect(screen.queryByText('new')).toBeNull())
})

it.each([[true], [false]])('SITE-102: when older_omitted is %s, says so only if older notes were left out', async (older_omitted) => {
  window.sessionStorage.setItem('kgeng_trips_admin_token', 'admin')
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ notes: [note], older_omitted })))
  render(<ThemeProvider><MemoryRouter><CmsMail /></MemoryRouter></ThemeProvider>)

  await screen.findByRole('button', { name: /ana/i })
  expect(screen.queryAllByText(/older notes are not shown/i)).toHaveLength(older_omitted ? 1 : 0)
})
