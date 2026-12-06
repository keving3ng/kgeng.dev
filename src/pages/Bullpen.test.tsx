// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../contexts/ThemeContext'
import Bullpen from './Bullpen'
import type { Post } from '../types/post'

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

describe('Bullpen page', () => {
  it("shows the map placeholder and only leon's posts, newest first", () => {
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
