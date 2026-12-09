// Shared Vitest setup (see vite.config.ts `test.setupFiles`). Only DOM-related
// plumbing lives here; node-environment tests skip it.
import { afterEach } from 'vitest'

if (typeof window !== 'undefined') {
  await import('@testing-library/jest-dom/vitest')
  const { cleanup } = await import('@testing-library/react')
  afterEach(() => cleanup())

  // jsdom has no matchMedia; ThemeContext and useStill need one.
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })

  // Nor scrollIntoView.
  Element.prototype.scrollIntoView = () => {}

  // Nor ResizeObserver; nothing has a size in jsdom anyway.
  window.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
}
