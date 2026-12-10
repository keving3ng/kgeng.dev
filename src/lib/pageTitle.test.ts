import { describe, expect, it } from 'vitest'
import { DEFAULT_TAB_TITLE, tabTitle } from './pageTitle'

describe('tabTitle', () => {
  it.each([
    ['writing', 'writing · kevin geng'],
    ['  My First Post ', 'my first post · kevin geng'],
    ['', DEFAULT_TAB_TITLE],
  ])('turns %j into %j', (pageTitle, expected) => {
    expect(tabTitle(pageTitle)).toBe(expected)
  })
})
