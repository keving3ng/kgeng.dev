import { describe, expect, it } from 'vitest'
import { streaksOf } from './stats'

describe('streaksOf', () => {
  it.each([
    ['a run ending today', ['2026-12-05', '2026-12-06', '2026-12-07'], '2026-12-07', { current: 3, best: 3 }],
    ['a run that ended yesterday still counts', ['2026-12-05', '2026-12-06'], '2026-12-07', { current: 2, best: 2 }],
    ['a run that ended two days ago is over', ['2026-12-04', '2026-12-05'], '2026-12-07', { current: 0, best: 2 }],
    ['several changes on one day are one day', ['2026-12-07', '2026-12-07'], '2026-12-07', { current: 1, best: 1 }],
    ['the best run can be older than the current one', ['2026-11-01', '2026-11-02', '2026-11-03', '2026-12-07'], '2026-12-07', { current: 1, best: 3 }],
    ['a run across a month end', ['2026-11-30', '2026-12-01'], '2026-12-01', { current: 2, best: 2 }],
    ['no changes', [], '2026-12-07', { current: 0, best: 0 }],
  ])('%s', (_label, days, today, expected) => {
    expect(streaksOf(days, today)).toEqual(expected)
  })
})
