import { describe, expect, it } from 'vitest'
import { parseSyncBody } from './_syncBody'

describe('parseSyncBody', () => {
  it.each([
    ['an empty body', '', undefined],
    ['a blank body', '  \n', undefined],
    ['an empty object', '{}', undefined],
    ['a blank page id', '{"notionPageId":"  "}', undefined],
    ['a page id', '{"notionPageId":" abc "}', 'abc'],
  ])('accepts %s', (_name, text, notionPageId) => {
    expect(parseSyncBody(text)).toEqual({ ok: true, notionPageId })
  })

  it.each([
    ['invalid json', '{nope'],
    ['an array', '[]'],
    ['a string', '"abc"'],
    ['a numeric page id', '{"notionPageId":5}'],
  ])('refuses %s', (_name, text) => {
    expect(parseSyncBody(text).ok).toBe(false)
  })
})
