import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import CmsLogin from './CmsLogin'

describe('SITE-109: cms sign-in refusals', () => {
  afterEach(() => void (cleanup(), vi.unstubAllGlobals()))

  it.each([
    [401, 'invalid passcode', 'invalid passcode'],
    [429, 'sign-in locked: try again in 15 min', 'sign-in locked: try again in 15 min'],
    [503, 'sign-in is unavailable', 'sign-in is unavailable'],
  ])('announces a %s as the reason the server gave', async (status, error, shown) => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error }), { status }))
    render(<MemoryRouter><CmsLogin /></MemoryRouter>)
    const input = screen.getByPlaceholderText('passcode')
    fireEvent.change(input, { target: { value: 'guess' } })
    fireEvent.submit(input)
    expect((await screen.findByRole('alert')).textContent).toBe(shown)
  })
})
