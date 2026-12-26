import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../contexts/ThemeContext'
import Bullpen from './Bullpen'

vi.mock('../hooks/useBullpenSnapshot', () => ({
  useBullpenSnapshot: () => ({ data: { snapshot: null, receivedAt: null }, loading: false, error: null }),
}))

describe('Bullpen page', () => {
  it('shows the map placeholder', () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/bullpen']}>
          <Bullpen />
        </MemoryRouter>
      </ThemeProvider>,
    )
    expect(screen.getByText(/hasn't checked in yet/)).toBeInTheDocument()
  })
})
