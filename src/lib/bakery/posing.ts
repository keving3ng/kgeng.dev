import { standing, stepFeet, type Pose } from './figure'
import type { Person } from './person'
import type { Activity } from './stations'

const FAST_WALKER = 115
const SHUT = 0.1
/** How fast the legs go while climbing the stairs. */
const CLIMB_STRIDE = 0.16

/** What each activity looks like. `time` is in seconds. */
const ACTIVITY_POSES: Record<Activity, (pose: Pose, person: Person, time: number) => void> = {
  stand: () => {},
  talk: (pose, { character }, time) => {
    pose.hop = Math.max(0, Math.sin(time * 5 + character.halfWidth * 2)) * 2.4
    pose.lean = Math.sin(time * 2 + character.halfHeight) * 4
    pose.look.x = 1.6
  },
  type: (pose, _person, time) => {
    pose.hop = Math.abs(Math.sin(time * 13)) * 1.6
    pose.look.y = 1.8
  },
  read: (pose, _person, time) => {
    pose.look = { x: Math.sin(time * 2) * 2, y: 1.6 }
  },
  run: (pose, person, time) => {
    stepFeet(pose, time * (person.id === 'kevin' ? 11 : 15), 10, person.character.bounce)
    pose.lean = 5
    pose.look.x = 1.8
  },
  lift: (pose, _person, time) => {
    pose.stretchY = 0.86 + liftHeight(time) * 0.2
  },
  eat: (pose, _person, time) => {
    pose.stretchY = 1 + Math.sin(time * 8) * 0.03
    pose.look.x = 1.2
  },
  play: (pose, _person, time) => {
    pose.hop = Math.abs(Math.sin(time * 5)) * 6
    pose.leftFoot.x = Math.sin(time * 12) * 4
    pose.rightFoot.x = -pose.leftFoot.x
    pose.look = { x: 1.8, y: -1 }
  },
  knead: (pose, _person, time) => {
    const push = Math.sin(time * 7)
    pose.stretchY = 1 + push * 0.12
    pose.stretchX = 1 - push * 0.1
    pose.look.y = 2
  },
  throw: (pose) => {
    pose.look = { x: 1.8, y: -1 }
  },
  nap: (pose, _person, time) => {
    const breath = Math.sin(time * 1.6)
    pose.eyelids = SHUT
    pose.stretchY = 0.84 + breath * 0.05
    pose.stretchX = 1.1 - breath * 0.03
    pose.leftFoot.x = -5
    pose.rightFoot.x = 5
  },
  selfie: (pose, _person, time) => {
    pose.lean = Math.sin(time * 1.5) * 9
    pose.look.y = -1.5
  },
  dizzy: (pose, _person, time) => {
    pose.look = { x: Math.cos(time * 14) * 2, y: Math.sin(time * 14) * 2 }
    pose.lean = Math.sin(time * 12) * 6
  },
}

/** From 0 (down) to 1 (overhead). */
export const liftHeight = (time: number): number => Math.max(0, Math.sin(time * 2.6))

export function poseHeld(pose: Pose, time: number): void {
  pose.lean = Math.sin(time * 9) * 10
  pose.leftFoot = { x: Math.sin(time * 22) * 8, y: -7 }
  pose.rightFoot = { x: -pose.leftFoot.x, y: -7 }
  pose.stretchX = 0.9
  pose.stretchY = 1.14
  pose.eyelids = 1.25
}

function poseFalling(pose: Pose): void {
  pose.stretchX = 0.85
  pose.stretchY = 1.2
  pose.leftFoot.y = 5
  pose.rightFoot.y = 5
  pose.eyelids = 1.3
}

function poseWalking(pose: Pose, { character, stride, riding, goal, y }: Person): void {
  if (riding) {
    stepFeet(pose, y * CLIMB_STRIDE, 6, character.bounce)
    pose.look.y = Math.sign(goal.y - y) * 1.8
    return
  }
  const isFast = character.speed > FAST_WALKER
  stepFeet(pose, stride, isFast ? 9 : 6, character.bounce)
  pose.lean = Math.sin(stride) * (isFast ? 4 : 7) + (isFast ? 6 : 0)
  pose.look.x = 1.8
}

function poseBusy(pose: Pose, person: Person, time: number): void {
  const { character, activity } = person
  pose.stretchY = 1 + Math.sin(time * 2.2 + character.halfWidth) * 0.02
  pose.look.x = Math.sin(time * 0.7 + character.halfWidth * 3) * 1.6
  ACTIVITY_POSES[activity](pose, person, time)
}

export function poseOf(person: Person, time: number): Pose {
  const pose = standing()
  if (person.state === 'held') poseHeld(pose, time)
  else if (person.state === 'falling') poseFalling(pose)
  else if (person.state === 'walking') poseWalking(pose, person)
  else poseBusy(pose, person, time)
  pose.hop += person.hop
  if (person.blinkIn < 0) pose.eyelids = SHUT
  return pose
}
