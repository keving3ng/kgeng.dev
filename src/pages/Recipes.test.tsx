import { afterEach, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../contexts/ThemeContext'
import Recipes from './Recipes'

const UNKNOWN_NOTE = /couldn’t check/

function showRecipe(hasContent: boolean | null): void {
  const recipe = { id: 'r1', name: 'Mapo Tofu', url: 'https://example.com/tofu', notes: null, tags: [], hasContent }
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([recipe])))
  render(<ThemeProvider><MemoryRouter><Recipes /></MemoryRouter></ThemeProvider>)
}

afterEach(() => vi.unstubAllGlobals())

it.each([
  { state: 'unknown', hasContent: null, href: '/picks/recipes/r1', saysUnknown: true },
  { state: 'written up', hasContent: true, href: '/picks/recipes/r1', saysUnknown: false },
  { state: 'empty', hasContent: false, href: 'https://example.com/tofu', saysUnknown: false },
])('links a recipe whose content is $state to the right page (SITE-105)', async ({ hasContent, href, saysUnknown }) => {
  showRecipe(hasContent)
  expect(await screen.findByRole('link', { name: 'mapo tofu' })).toHaveAttribute('href', href)
  expect(screen.queryAllByText(UNKNOWN_NOTE)).toHaveLength(saysUnknown ? 1 : 0)
})
