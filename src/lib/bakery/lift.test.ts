import { describe, expect, it } from 'vitest'
import { planBuilding } from './building'
import { Lift, LIFT_CAPACITY } from './lift'
import { createPerson, stepPerson, type Person } from './person'
import type { CharacterId } from './cast'

const FRAME = 1 / 30
const MAX_JUMP_PER_FRAME = 150 * FRAME + 0.001

function setup(): { levels: number[]; shaft: number; lift: Lift } {
  const { floorLevels, shaft } = planBuilding(4)
  return { levels: floorLevels, shaft, lift: new Lift(floorLevels[floorLevels.length - 2], shaft) }
}

function rider(id: CharacterId, shaft: number, from: number, to: number): Person {
  const person = createPerson(id)
  person.state = 'walking'
  person.x = shaft
  person.y = from
  person.goal = { x: shaft + 200, y: to }
  return person
}

function run(people: Person[], lift: Lift, shaft: number, seconds: number, check: () => void): void {
  for (let i = 0; i < seconds / FRAME; i++) {
    people.forEach((person) => stepPerson(person, FRAME, shaft, 1))
    lift.step(people, FRAME)
    check()
  }
}

describe('Lift', () => {
  it('SITE-63: the car stays where it stopped when nobody calls it, instead of snapping back to the street', () => {
    const { levels, shaft, lift } = setup()
    const person = rider('vivi', shaft, levels[levels.length - 2], levels[0])
    run([person], lift, shaft, 20, () => {})
    expect(Math.abs(person.y - levels[0])).toBeLessThan(0.5)
    const stoppedAt = lift.y
    expect(stoppedAt).toBeCloseTo(levels[0], 0)
    run([], lift, shaft, 5, () => expect(lift.y).toBe(stoppedAt))
  })

  it('SITE-63: three or more riders on different floors all arrive, never overlap and never teleport', () => {
    const { levels, shaft, lift } = setup()
    const ids: CharacterId[] = ['vivi', 'keg', 'leon', 'bullpen']
    const trips: [number, number][] = [
      [levels[0], levels[levels.length - 1]],
      [levels[1], levels[levels.length - 2]],
      [levels[levels.length - 2], levels[0]],
      [levels[levels.length - 1], levels[1]],
    ]
    const people = ids.map((id, i) => rider(id, shaft, trips[i][0], trips[i][1]))
    const last = people.map((p) => p.y)
    let mostAboard = 0
    run(people, lift, shaft, 60, () => {
      const aboard = people.filter((p) => p.riding)
      mostAboard = Math.max(mostAboard, aboard.length)
      expect(aboard.length).toBeLessThanOrEqual(LIFT_CAPACITY)
      aboard.forEach((p) => expect(p.y).toBeCloseTo(lift.y, 5))
      const slots = aboard.map((p) => p.liftSlot)
      expect(new Set(slots).size).toBe(slots.length)
      people.forEach((p, i) => {
        expect(Math.abs(p.y - last[i])).toBeLessThanOrEqual(MAX_JUMP_PER_FRAME)
        last[i] = p.y
      })
    })
    people.forEach((p, i) => {
      expect(p.y).toBe(trips[i][1])
      expect(p.riding).toBe(false)
    })
    expect(mostAboard).toBeGreaterThan(1)
  })

  it('SITE-63: more people than fit take turns', () => {
    const { levels, shaft, lift } = setup()
    const ids: CharacterId[] = ['vivi', 'keg', 'leon', 'bullpen', 'workbench', 'kevin']
    const people = ids.map((id) => rider(id, shaft, levels[0], levels[levels.length - 1]))
    run(people, lift, shaft, 90, () => {
      expect(people.filter((p) => p.riding).length).toBeLessThanOrEqual(LIFT_CAPACITY)
    })
    people.forEach((p) => expect(p.y).toBe(levels[levels.length - 1]))
  })
})
