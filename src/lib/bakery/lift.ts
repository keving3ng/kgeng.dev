import type { Person } from './person'
import { clamp } from './random'

/** How many people fit in the car at once. */
export const LIFT_CAPACITY = 4
/** Where each rider stands in the car, from the middle of the shaft. */
const SLOT_OFFSETS: readonly number[] = [-18, 18, -6, 6]
const MAX_SPEED = 150
const MIN_SPEED = 30
/** The car slows down this many times its distance from the stop, so it eases in. */
const EASE_PER_SECOND = 4
/** Pause at a stop while people get on and off. */
const DWELL_SECONDS = 0.5
/** Closer than this to a floor counts as being on it. */
const FLOOR_TOLERANCE = 0.5
/** A waiter this close to their standing place is at the lift and has pressed the call button. */
const AT_LIFT_TOLERANCE = 2

type Direction = -1 | 0 | 1

/**
 * One car on the shaft, shared by everybody. It keeps going the way it is going while somebody
 * ahead wants it (stops at floors on the way for anybody wanting to get on or off), then turns.
 * It stays where it is when nobody calls it, and nobody is moved except by the car itself.
 */
export class Lift {
  y: number
  private direction: Direction = 0
  private dwell = 0
  /** True between leaving a stop and arriving at the next one. */
  private moving = false

  constructor(parkedAt: number, private readonly shaft: number) {
    this.y = parkedAt
  }

  /** Moves the car and everyone aboard by one frame. Call after the people have walked. */
  step(people: readonly Person[], seconds: number): void {
    this.releaseThoseWhoLeft(people)
    this.assignSlots(people)
    const riders = people.filter((person) => this.isAboard(person))
    const waiters = people.filter((person) => this.isWaiting(person))
    if (!this.moving) this.stopAtFloor(riders, waiters)
    if (this.dwell > 0) {
      this.dwell -= seconds
    } else {
      this.travel(riders, waiters, seconds)
    }
    riders.filter((person) => person.riding).forEach((person) => {
      person.y = this.y
    })
  }

  private isAboard(person: Person): boolean {
    return person.state === 'walking' && person.riding
  }

  /** Walking to another floor, standing at the lift, not in the car yet. */
  private isWaiting(person: Person): boolean {
    if (person.state !== 'walking' || person.riding) return false
    if (Math.abs(person.y - person.goal.y) <= 2) return false
    return Math.abs(person.x - this.standingX(person)) <= AT_LIFT_TOLERANCE
  }

  private standingX(person: Person): number {
    return liftStandingX(this.shaft, person.liftSlot)
  }

  /** Anybody picked up, dropped or sent elsewhere is no longer aboard or in line. */
  private releaseThoseWhoLeft(people: readonly Person[]): void {
    people.forEach((person) => {
      const wantsLift = person.state === 'walking' && Math.abs(person.y - person.goal.y) > 2
      if (person.riding && !wantsLift && person.state !== 'walking') person.riding = false
      if (!wantsLift && !person.riding) person.liftSlot = null
    })
  }

  /** Walkers heading for the lift pick a free place to stand on that floor, and keep it. */
  private assignSlots(people: readonly Person[]): void {
    people.forEach((person) => {
      if (person.state !== 'walking' || person.riding || person.liftSlot !== null) return
      if (Math.abs(person.y - person.goal.y) <= 2) return
      const taken = people
        .filter((other) => other !== person && other.liftSlot !== null && !other.riding && Math.abs(other.y - person.y) <= 2)
        .map((other) => other.liftSlot)
      person.liftSlot = freeSlot(taken)
    })
  }

  /** Lets off anybody who has arrived, then takes on anybody waiting here while there is room. */
  private stopAtFloor(riders: Person[], waiters: Person[]): void {
    let changed = false
    const aboard = riders.filter((person) => {
      if (Math.abs(person.goal.y - this.y) > FLOOR_TOLERANCE) return true
      person.riding = false
      person.y = person.goal.y
      person.liftSlot = null
      changed = true
      return false
    })
    waiters.filter((person) => Math.abs(person.y - this.y) <= FLOOR_TOLERANCE).forEach((person) => {
      if (aboard.length >= LIFT_CAPACITY) return
      person.riding = true
      person.y = this.y
      person.liftSlot = freeSlot(aboard.map((rider) => rider.liftSlot))
      aboard.push(person)
      changed = true
    })
    if (changed) this.dwell = DWELL_SECONDS
  }

  /** The next floor to go to, or null to stay put. */
  private target(riders: Person[], waiters: Person[]): number | null {
    const callers = riders.length >= LIFT_CAPACITY ? [] : waiters
    const stops = [...riders.map((p) => p.goal.y), ...callers.map((p) => p.y)]
      .filter((stop) => Math.abs(stop - this.y) > FLOOR_TOLERANCE)
    if (stops.length === 0) return null
    const ahead = stops.filter((stop) => Math.sign(stop - this.y) === this.direction)
    const candidates = ahead.length > 0 ? ahead : stops
    return candidates.reduce((best, stop) => (Math.abs(stop - this.y) < Math.abs(best - this.y) ? stop : best))
  }

  private travel(riders: Person[], waiters: Person[], seconds: number): void {
    const target = this.target(riders, waiters)
    if (target === null) {
      this.direction = 0
      this.moving = false
      return
    }
    const gap = target - this.y
    this.direction = gap > 0 ? 1 : -1
    const speed = clamp(Math.abs(gap) * EASE_PER_SECOND, MIN_SPEED, MAX_SPEED)
    const move = Math.min(Math.abs(gap), speed * seconds)
    this.y += this.direction * move
    this.moving = Math.abs(gap) - move > FLOOR_TOLERANCE
    if (!this.moving) this.y = target
  }
}

/** Where somebody stands in the shaft, whether in the queue or in the car. */
export function liftStandingX(shaft: number, slot: number | null): number {
  return shaft + SLOT_OFFSETS[slot ?? 0]
}

function freeSlot(taken: readonly (number | null)[]): number {
  const free = SLOT_OFFSETS.findIndex((_, slot) => !taken.includes(slot))
  return free === -1 ? 0 : free
}
