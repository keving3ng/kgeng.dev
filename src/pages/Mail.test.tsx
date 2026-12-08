// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../contexts/ThemeContext'
import Mail from './Mail'

vi.mock('../hooks/usePosts', () => ({ usePosts: () => ({ posts: [], loading: false, error: null }) }))

const fetchMock = vi.fn()

function renderMail() {
  return render(
    <ThemeProvider>
      <MemoryRouter>
        <Mail />
      </MemoryRouter>
    </ThemeProvider>,
  )
}

beforeEach(() => {
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key')
  vi.stubGlobal('fetch', fetchMock)
  // Fake Turnstile: passes the human check straight away.
  window.turnstile = { render: (_el, opts) => (opts.callback('tok'), 'w1'), reset: () => {}, remove: () => {} }
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  delete window.turnstile
})

async function writeAndSend(text: string) {
  fireEvent.change(screen.getByRole('textbox', { name: /note/ }), { target: { value: text } })
  const send = screen.getByRole('button', { name: 'drop it in the slot' })
  await vi.waitFor(() => expect(send).toBeEnabled())
  fireEvent.click(send)
}

describe('Mail', () => {
  it('sends the note with the human check token and shows the receipt code', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ receipt: 'MR-7Q3F' }), { status: 201 }))
    renderMail()
    await writeAndSend('hi kevin')
    expect(await screen.findByText('mr-7q3f')).toBeInTheDocument()
    const sent = JSON.parse(fetchMock.mock.calls[0]![1].body as string)
    expect(sent).toMatchObject({ body: 'hi kevin', website: '', turnstile_token: 'tok' })
  })

  it('shows the server error (e.g. mail room full) and keeps the note', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: 'the mail room is full today' }), { status: 503 }))
    renderMail()
    await writeAndSend('hi kevin')
    expect(await screen.findByRole('alert')).toHaveTextContent('the mail room is full today')
    expect(screen.getByRole('textbox', { name: /note/ })).toHaveValue('hi kevin')
  })

  it('stays closed when no turnstile site key is built in', () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
    renderMail()
    expect(screen.getByText(/not open yet/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'drop it in the slot' })).toBeNull()
  })
})
