// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createPageBody } from '../../contexts/PageContext'
import { Company } from './company'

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
