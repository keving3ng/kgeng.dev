// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createPageBody } from '../../contexts/PageContext'
import { Company } from './company'
import type { Friend } from './friend'

const FLOOR = { element: {} as Element, left: 0, right: 1000, top: 600, steps: [], height: 0 }

function landBall(company: Company): void {
  for (let i = 0; i < 600 && !company.ball.platform; i++) company.tick(1 / 60)
}

describe('Company keep-ups (SITE-58)', () => {
  it('counts only touches in the air, announces them when the ball lands, then starts again', () => {
    const company = new Company(createPageBody())
    const lines: string[] = []
    company.onSpeak = (_friend, line) => lines.push(line)
    company.setGround([FLOOR], { top: 0, height: 800, width: 1000, pageHeight: 800 })
    company.friends.forEach((friend) => company.pickUp(friend))
    const touch = (): void => company.throwBall({ x: 0, y: -400 })

    touch()
    for (let i = 0; i < 3; i++) touch()
    landBall(company)
    expect(lines).toEqual(['3 in a row.'])

    touch()
    touch()
    landBall(company)
    expect(lines).toEqual(['3 in a row.'])
  })
})

/** Mulberry32: a small seeded stand-in for Math.random. */
function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const HEADING = { element: {} as Element, left: 100, right: 700, top: 300, steps: [{ element: {} as HTMLElement, left: 100, right: 700, top: 300 }], height: 0 }

/** Ten quiet minutes: how often each friend starts something else (a new state or pastime). */
function activityChanges(seed: number): Record<'kevin' | 'leon', number> {
  vi.spyOn(Math, 'random').mockImplementation(seeded(seed))
  const company = new Company(createPageBody())
  company.setGround([HEADING, FLOOR], { top: 0, height: 800, width: 1000, pageHeight: 800 })
  const counts = { kevin: 0, leon: 0 }
  const doing = (friend: Friend): string => `${friend.state}:${friend.pastime}`
  const before = company.friends.map(doing)
  for (let i = 0; i < 600 * 60; i++) {
    company.tick(1 / 60)
    company.friends.forEach((friend, n) => {
      if (doing(friend) !== before[n]) counts[friend.id] += 1
      before[n] = doing(friend)
    })
  }
  vi.restoreAllMocks()
  return counts
}

/** Measured on the code before SITE-57: seeds 1 to 5, ten minutes each. */
const BEFORE = { kevin: 527, leon: 442 }

describe('Company pace (SITE-57)', () => {
  it('switches activities about half as often as before (40% to 60% fewer)', () => {
    const total = { kevin: 0, leon: 0 }
    for (const seed of [1, 2, 3, 4, 5]) {
      const counts = activityChanges(seed)
      total.kevin += counts.kevin
      total.leon += counts.leon
    }
    for (const id of ['kevin', 'leon'] as const) {
      expect(total[id]).toBeGreaterThanOrEqual(BEFORE[id] * 0.4)
      expect(total[id]).toBeLessThanOrEqual(BEFORE[id] * 0.6)
    }
  })
})
