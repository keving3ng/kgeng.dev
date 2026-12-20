import { afterEach, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import App from '../App'

vi.mock('../services/api', () => ({ apiJson: () => Promise.reject(new Error('offline')) }))

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition')
})

it('turns to a page that is already drawn, not a loading note (SITE-86 lazy routes)', async () => {
  window.history.replaceState(null, '', '/about')
  render(<App />)
  expect(await screen.findByRole('heading', { level: 1, name: 'what i do for work' })).toBeInTheDocument()

  const drawn: Array<string | null> = []
  const startViewTransition = (update: () => void) => {
    update()
    drawn.push(document.querySelector('h1')?.textContent ?? null)
    const settled = Promise.resolve(undefined)
    return { finished: settled, ready: settled, updateCallbackDone: settled, skipTransition: () => {} }
  }
  Object.assign(document, { startViewTransition })
  await act(async () => {
    window.history.pushState(null, '', '/writing')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })

  expect(await screen.findByRole('heading', { level: 1, name: 'writing' })).toBeInTheDocument()
  expect(drawn).toEqual(['writing'])
})
