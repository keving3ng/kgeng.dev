import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import ErrorBoundary from './ErrorBoundary'

function Crash(): never {
  throw new Error('boom')
}

it('SITE-81: a crashed page links home and clears when the route changes', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  render(
    <MemoryRouter initialEntries={['/crash']}>
      <Link to="/fine">nav</Link>
      <ErrorBoundary>
        <Routes>
          <Route path="/crash" element={<Crash />} />
          <Route path="/fine" element={<p>fine child</p>} />
        </Routes>
      </ErrorBoundary>
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: 'back home' })).toHaveAttribute('href', '/')
  fireEvent.click(screen.getByRole('link', { name: 'nav' }))
  expect(screen.getByText('fine child')).toBeInTheDocument()
  vi.restoreAllMocks()
})
