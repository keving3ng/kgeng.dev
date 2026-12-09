// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'

vi.mock('../services/api', () => ({ apiJson: () => Promise.reject(new Error('offline')) }))

vi.mock('react-router-dom', async (original) => ({
  ...(await original<typeof import('react-router-dom')>()),
  BrowserRouter: ({ children }: { children: React.ReactNode }) => (
    <MemoryRouter initialEntries={[window.location.pathname + window.location.search]}>{children}</MemoryRouter>
  ),
}))

it('shows no back button on the first page of a visit, even after a redirect', async () => {
  window.history.replaceState(null, '', '/cv')
  render(<App />)
  expect(await screen.findByRole('heading', { level: 1, name: 'what i do for work' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'back' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'home' })).toBeInTheDocument()
})

describe('old links', () => {
  it.each([
    ['/?type=project', 'projects'],
    ['/?type=post', 'writing'],
    ['/?type=tool', 'kevin geng'],
    ['/tools/splits', 'kevin geng'],
    ['/cv', 'what i do for work'],
  ])('%s opens "%s", even with the api down', async (url, title) => {
    window.history.replaceState(null, '', url)
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument()
  })
})

it('holds still when the visitor asks for reduced motion', async () => {
  const { matchMedia } = window
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ ...matchMedia(query), matches: query.includes('reduced-motion') }))
  const { container } = render(<App />)
  await waitFor(() => expect(container.querySelector('.wall')).toHaveAttribute('data-alive', 'still'))
})
