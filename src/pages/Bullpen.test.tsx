// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../contexts/ThemeContext'
import Bullpen from './Bullpen'
import { selectBullpenPosts } from '../lib/bullpenPosts'
import type { Post } from '../types/post'

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
})

const posts: Post[] = [
  { id: 'n1', title: 'Kevin Post', slug: 'kevin-post', tags: [], date: '2026-12-03', source: 'notion' },
  { id: 'bullpen:week-1', title: 'Week 1', slug: 'week-1', tags: [], date: '2026-11-20', source: 'bullpen' },
  { id: 'bullpen:week-2', title: 'Week 2', slug: 'week-2', tags: [], date: '2026-11-27', source: 'bullpen' },
]

vi.mock('../hooks/usePosts', () => ({
  usePosts: () => ({ posts, loading: false, error: null }),
}))

vi.mock('../hooks/useBullpenSnapshot', () => ({
  useBullpenSnapshot: () => ({ data: { snapshot: null, receivedAt: null }, loading: false, error: null }),
}))

afterEach(() => cleanup())

describe('Bullpen page', () => {
  it("keeps only leon's posts, newest first", () => {
    expect(selectBullpenPosts(posts).map((p) => p.slug)).toEqual(['week-2', 'week-1'])
  })

  it("shows the map placeholder and leon's posts", () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/bullpen']}>
          <Bullpen />
        </MemoryRouter>
      </ThemeProvider>,
    )
    expect(screen.getByText(/hasn't checked in yet/)).toBeInTheDocument()
    const blog = screen.getByRole('region', { name: "leon's blog" })
    const links = within(blog).getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(links).toEqual(['/post/week-2', '/post/week-1'])
    expect(within(blog).queryByText('kevin post')).toBeNull()
  })
})
