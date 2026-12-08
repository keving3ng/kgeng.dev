import { describe, expect, it } from 'vitest'
import { buildingsFor, changesFromCommits, streaksOf, toPublicCity, type GitCommit } from './history'

const commit = (sha: string, date: string, subject: string, body = ''): GitCommit => ({ sha, date, author: 'Kevin', subject, body })

const COMMITS = [
  commit('c3', '2026-12-06T12:00:00Z', 'refactor(SITE-34): second pass'),
  commit('c1', '2026-12-03T09:00:00Z', 'feat(cms): bullpen publish endpoint', 'Leon needs to post.\n\nCo-Authored-By: Claude <x@y>'),
  commit('c2', '2026-12-04T09:00:00Z', 'refactor(SITE-34): first pass'),
  commit('c4', '2026-12-06T13:00:00Z', 'chore: redeploy to pick up BULLPEN_PUBLISH_SECRET (SITE-31)'),
]

describe('changesFromCommits', () => {
  it('counts a ticket once, shipped when its last commit lands, and skips redeploy-only commits', () => {
    const changes = changesFromCommits(COMMITS)
    expect(changes.map((c) => [c.id, c.shippedAt, c.commits])).toEqual([
      ['c1', '2026-12-03T09:00:00Z', 1],
      ['SITE-34', '2026-12-06T12:00:00Z', 2],
    ])
    expect(changes[0]).toMatchObject({ street: 'cms', why: 'Leon needs to post.', who: ['Kevin', 'Claude'] })
  })
})

describe('buildingsFor', () => {
  it('adds a floor per change and starts a new building on the same street when one is full', () => {
    const changes = changesFromCommits(['a', 'b', 'c'].map((sha, i) => commit(sha, `2026-12-0${i + 1}T00:00:00Z`, 'fix(trips): x')))
    expect(buildingsFor(changes, 2).map((b) => [b.id, b.changes.length])).toEqual([['trips#1', 2], ['trips#2', 1]])
  })
})

describe('streaksOf', () => {
  it.each([
    ['a ship today extends the run', '2026-12-05', { current: 3, longest: 3, activeDays: 4 }],
    ['no ship yet today keeps yesterday’s run', '2026-12-06', { current: 3, longest: 3, activeDays: 4 }],
    ['a missed day ends the run', '2026-12-07', { current: 0, longest: 3, activeDays: 4 }],
    ['ships after asOf are ignored', '2026-12-04', { current: 2, longest: 2, activeDays: 3 }],
  ])('%s', (_name, asOf, expected) => {
    const shipped = ['2026-12-01T10:00:00Z', '2026-12-03T10:00:00Z', '2026-12-04T23:00:00Z', '2026-12-05T01:00:00Z']
    expect(streaksOf(shipped, asOf)).toEqual(expected)
  })
})

describe('toPublicCity', () => {
  it('carries only floor dates, and names only allowlisted projects', () => {
    const changes = changesFromCommits(COMMITS)
    const city = toPublicCity(
      [
        { key: 'secret-thing', label: 'Secret Thing', complete: true, changes },
        { key: 'kgeng-dev', label: 'kgeng.dev', complete: true, changes },
      ],
      new Set(['kgeng-dev']),
    )
    expect(city.map((p) => p.label)).toEqual(['kgeng.dev', null])
    const text = JSON.stringify(city)
    for (const leak of ['Secret', 'secret-thing', 'SITE-34', 'pass', 'Kevin', 'Leon', 'cms']) expect(text).not.toContain(leak)
  })
})
