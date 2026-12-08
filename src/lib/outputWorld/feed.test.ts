import { describe, expect, it } from 'vitest'
import { parseOutputWorldFeed } from './feed'

const valid = {
  version: 1,
  generated_at: '2026-12-08T10:00:00Z',
  changes: [
    { project: 'workbench', day: '2026-12-07' },
    { project: null, day: '2026-12-07' },
  ],
}

describe('parseOutputWorldFeed', () => {
  it('accepts approved project keys and the unnamed bucket', () => {
    expect(parseOutputWorldFeed(valid)).toEqual({ ok: true, feed: valid })
  })

  it.each([
    ['a ticket id on a change', { ...valid, changes: [{ project: 'workbench', day: '2026-12-07', ticket: 'X-1' }] }],
    ['an extra top-level field', { ...valid, authors: [] }],
    ['a project that is not approved', { ...valid, changes: [{ project: 'some-private-project', day: '2026-12-07' }] }],
    ['a day with a time of day', { ...valid, changes: [{ project: null, day: '2026-12-07T10:00:00Z' }] }],
    ['a day that is not on the calendar', { ...valid, changes: [{ project: null, day: '2026-02-30' }] }],
    ['a missing project', { ...valid, changes: [{ day: '2026-12-07' }] }],
    ['changes that are not a list', { ...valid, changes: 'many' }],
    ['another version', { ...valid, version: 2 }],
  ])('rejects %s', (_label, body) => {
    expect(parseOutputWorldFeed(body).ok).toBe(false)
  })
})
