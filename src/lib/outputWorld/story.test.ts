import { describe, expect, it } from 'vitest'
import { ordinal, spanLabel, storyOf } from './story'

const days = (...list: string[]) => list.map((day) => ({ day }))

describe('storyOf', () => {
  it('finds runs, quiet spells, chapters and milestones in unsorted changes', () => {
    const changes = [
      ...days('2026-11-02', '2026-11-01', '2026-11-01', '2026-11-03'),
      ...days('2026-11-06'), // quiet 2 days: not a quiet spell, same chapter
      ...days('2026-11-20', '2026-11-21', '2026-11-21', '2026-11-21', '2026-11-21'), // quiet 13 days: new chapter
    ]
    const story = storyOf(changes)!
    expect(story).toMatchObject({ first: '2026-11-01', last: '2026-11-21', changes: 10, activeDays: 6, spanDays: 21, busiest: { day: '2026-11-21', changes: 4 } })
    expect(story.runs.map((r) => [r.start, r.days, r.changes])).toEqual([['2026-11-01', 3, 4], ['2026-11-20', 2, 5]])
    expect(story.bestRun.start).toBe('2026-11-01')
    expect(story.quiets).toEqual([{ start: '2026-11-07', end: '2026-11-19', days: 13 }])
    expect(story.chapters.map((c) => [c.start, c.end, c.changes])).toEqual([['2026-11-01', '2026-11-06', 5], ['2026-11-20', '2026-11-21', 5]])
    expect(story.milestones.map((m) => [m.n, m.day])).toEqual([[1, '2026-11-01'], [10, '2026-11-21']])
    expect(story.days.map((d) => d.firstNumber)).toEqual([1, 3, 4, 5, 6, 7])
  })
})

describe('labels', () => {
  it.each([[1, '1st'], [2, '2nd'], [3, '3rd'], [4, '4th'], [11, '11th'], [12, '12th'], [21, '21st'], [100, '100th']])('ordinal(%i) is %s', (n, label) => {
    expect(ordinal(n)).toBe(label)
  })

  it.each([
    ['2026-10-21', '2026-10-21', 'oct 21'],
    ['2026-10-21', '2026-10-24', 'oct 21 – 24'],
    ['2026-10-30', '2026-11-02', 'oct 30 – nov 2'],
  ])('spanLabel %s..%s', (start, end, label) => {
    expect(spanLabel({ start, end, days: 0 })).toBe(label)
  })
})
