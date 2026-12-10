import { describe, expect, it } from 'vitest'
import { readingMinutes } from './readingTime'

const words = (count: number) => Array.from({ length: count }, () => 'word').join(' ')
const paragraph = (text: string) => ({ type: 'paragraph', paragraph: { rich_text: [{ plain_text: text }] } })

describe('readingMinutes', () => {
  it.each([
    ['an empty post still takes a minute', { blocks: [], markdown: null }, 1],
    ['markdown rounds up', { blocks: [], markdown: words(201) }, 2],
    ['exactly 200 words is one minute', { blocks: [], markdown: words(200) }, 1],
    // Bug prevented: words inside nested blocks (columns, toggles) must count.
    ['notion blocks count, including nested children', { blocks: [paragraph(words(150)), { children: [paragraph(words(150))] }], markdown: 'ignored' }, 2],
  ])('%s', (_label, post, minutes) => {
    expect(readingMinutes(post)).toBe(minutes)
  })
})
