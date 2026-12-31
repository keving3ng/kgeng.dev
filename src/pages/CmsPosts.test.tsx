import { afterEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../contexts/ThemeContext'
import CmsPosts from './CmsPosts'

const post = {
  id: 'p1', notionPageId: 'p1', title: 'Original', slug: 'my-post', tags: [], date: null, source: 'notion', published: true,
  blockCount: 1, syncedAt: '2026-12-31', createdAt: '2026-12-31', updatedAt: '2026-12-31',
}
const clashes = [{ slug: 'my-post', pages: [{ notionPageId: 'p1', title: 'Original' }, { notionPageId: 'p2', title: 'Copy' }] }]

afterEach(() => {
  vi.unstubAllGlobals()
  window.sessionStorage.clear()
})

it.each([
  ['a page clash', 1, { skipped: [], clashes }, /2 posts use the slug “my-post”.*original.*copy/i],
  ['a bullpen clash', 1, { skipped: ['my-post'], clashes: [] }, /“my-post” belongs to a bullpen post/i],
])('SITE-107: a one-post sync skipped by %s names the clash and does not claim success', async (_what, button, left, message) => {
  window.sessionStorage.setItem('kgeng_trips_admin_token', 'admin')
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    Response.json(url.endsWith('/sync') ? { synced: 0, created: 0, updated: 0, ...left } : [post])))
  render(<ThemeProvider><MemoryRouter><CmsPosts /></MemoryRouter></ThemeProvider>)

  await screen.findByText('/post/my-post')
  fireEvent.click(screen.getAllByRole('button', { name: 'sync' })[button]!)

  expect((await screen.findByRole('alert')).textContent).toMatch(message)
  expect(screen.queryByText(/synced latest content/i)).toBeNull()
})
