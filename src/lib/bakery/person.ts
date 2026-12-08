import type { Point } from '../living/outline'
import type { RoomId } from './building'
import { CAST, type Character, type CharacterId } from './cast'
import type { Good } from './goods'
import { between, clamp } from './random'
import type { Activity, Station } from './stations'

export interface Person {
  id: CharacterId
  character: Character
  x: number
  y: number
  /** Null while outside on the pavement. */
  room: RoomId | null
  facing: 1 | -1
  state: 'busy' | 'walking' | 'held' | 'falling' | 'away'
  activity: Activity
  /** Until a busy person is done. */
  secondsLeft: number
  /** What happens on arrival, or when done. Without it they decide for themselves. */
  then: (() => void) | null
  goal: Point
  riding: boolean
  /** Grows while walking, and drives the legs. */
  stride: number
  hop: number
  fallSpeed: number
  item: Good | null
  station: Station | null
  blinkIn: number
}

const GRAVITY = 1500
const BLINK_SECONDS = 0.12
const STRIDE_PER_UNIT = 0.16
const MIN_LIFT_SPEED = 130
const DIZZY_SECONDS = 1

export function createPerson(id: CharacterId): Person {
  return {
    id,
    character: CAST[id],
    x: 0,
    y: 0,
    room: null,
    facing: 1,
    state: 'busy',
    activity: 'stand',
    secondsLeft: 0,
    then: null,
    goal: { x: 0, y: 0 },
    riding: false,
    stride: Math.random() * 6,
    hop: 0,
    fallSpeed: 0,
    item: null,
    station: null,
    blinkIn: between(1, 5),
  }
}

export function keepBusy(person: Person, activity: Activity, seconds: number, then: (() => void) | null = null): void {
  person.state = 'busy'
  person.activity = activity
  person.secondsLeft = seconds
  person.then = then
}

function finish(person: Person): void {
  const then = person.then
  person.then = null
  then?.()
}

/** Walks to the goal, by way of the lift when it is on another floor. */
function walk(person: Person, seconds: number, shaft: number, hurry: number): void {
  const distance = person.character.speed * hurry * seconds
  const otherFloor = Math.abs(person.y - person.goal.y) > 2
  const goalX = otherFloor ? shaft : person.goal.x
  const gap = goalX - person.x
  person.riding = false
  if (Math.abs(gap) > distance) {
    person.facing = gap > 0 ? 1 : -1
    person.x += person.facing * distance
    person.stride += distance * STRIDE_PER_UNIT
    return
  }
  person.x = goalX
  if (otherFloor) {
    const climb = Math.max(MIN_LIFT_SPEED, person.character.speed * 1.4) * hurry * seconds
    person.riding = true
    person.y += clamp(person.goal.y - person.y, -climb, climb)
    return
  }
  person.y = person.goal.y
  const then = person.then
  keepBusy(person, 'stand', 1)
  then?.()
}

function fall(person: Person, seconds: number): void {
  person.fallSpeed += GRAVITY * seconds
  person.y += person.fallSpeed * seconds
  if (person.y < person.goal.y) return
  person.y = person.goal.y
  keepBusy(person, 'dizzy', DIZZY_SECONDS, person.then)
}

/** Moves somebody on by one frame. Returns true when they have nothing left to do. */
export function stepPerson(person: Person, seconds: number, shaft: number, hurry: number): boolean {
  person.blinkIn -= seconds
  if (person.blinkIn < -BLINK_SECONDS) person.blinkIn = between(2, 6)
  person.hop *= Math.exp(-seconds * 5)
  if (person.state === 'walking') walk(person, seconds, shaft, hurry)
  if (person.state === 'falling') fall(person, seconds)
  if (person.state !== 'busy') return false
  person.secondsLeft -= seconds
  if (person.secondsLeft > 0) return false
  if (!person.then) return true
  finish(person)
  return false
}
