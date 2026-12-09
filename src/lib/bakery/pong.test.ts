import { describe, expect, it } from 'vitest'
import { PongMatch, playPoint } from './pong'

const always = (value: number) => (): number => value

describe('a point of ping pong', () => {
  it('bounces on the table between hits and ends on the floor past the player who missed', () => {
    const { flights, winner } = playPoint(0, always(0))
    expect(flights.filter((f) => f.hitBy !== undefined).map((f) => f.hitBy)).toEqual([0, 1])
    expect(winner).toBe(1)
    expect(flights[flights.length - 1].to.y).toBeGreaterThan(140)
    expect(flights[flights.length - 1].to.x).toBeLessThan(30)
  })
})

describe('PongMatch', () => {
  it('counts the point for the winner, and the player who missed serves next', () => {
    const match = new PongMatch(always(0))
    let frame = match.step(0)
    for (let i = 0; i < 400 && frame.score[1] === 0; i++) frame = match.step(0.05)
    expect(frame.score).toEqual([0, 1])
    frame = match.step(0.95)
    expect(frame.ball.x).toBeLessThan(70)
    expect(frame.swinging).toEqual([true, false])
  })

  it('starts a new game after 11', () => {
    const match = new PongMatch(always(0))
    let max = 0
    for (let i = 0; i < 20000; i++) max = Math.max(max, ...match.step(0.05).score)
    expect(max).toBe(11)
  })
})
