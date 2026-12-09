import { GOODS, type Good } from '../bakery/goods'
import { Figure, figureMarkup, standing, stepFeet, type Pose } from '../bakery/figure'
import { poseHeld } from '../bakery/posing'
import type { Platform } from './ground'

/** Kevin or leon on the page: what they are doing, and how that looks. */

export type FriendId = 'kevin' | 'leon'
export type Pastime = 'stand' | 'sit' | 'eat' | 'nap' | 'note' | 'push' | 'dizzy'

export interface Flight {
  fromX: number
  fromY: number
  toX: number
  progress: number
  seconds: number
}

export interface Friend {
  id: FriendId
  group: SVGGElement
  x: number
  y: number
  platform: Platform | null
  state: 'resting' | 'walking' | 'flying' | 'falling' | 'held'
  pastime: Pastime
  secondsLeft: number
  /** What happens on arrival, or when done. Without it they decide for themselves. */
  then: (() => void) | null
  goalX: number
  /** 1 is a stroll. */
  pace: number
  flight: Flight | null
  fallSpeed: number
  facing: 1 | -1
  stride: number
  hop: number
  blinkIn: number
  item: Good | null
}

const SVG = 'http://www.w3.org/2000/svg'
const RUNNING_PACE = 1.4
const SHUT = 0.1
/** How far they sink when they sit on the edge of a letter. */
const SIT_DEPTH: Record<FriendId, number> = { kevin: 15, leon: 8 }
const BALLOON = '<path d="M14-34Q22-70 16-92" stroke="#2a1636" stroke-width="1.5" fill="none"/><ellipse cx="16" cy="-112" rx="17" ry="21" fill="#ff5a4d" stroke="#2a1636" stroke-width="2"/><path d="M9-120q2-6 7-7" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>'
const UMBRELLA = '<path d="M14-30V-100" stroke="#2a1636" stroke-width="3"/><path d="M-22-92Q14-140 50-92q-9-7-18 0-9-7-18 0-9-7-18 0-9-7-18 0z" fill="#ffd35c" stroke="#2a1636" stroke-width="2"/>'

export function createFriend(id: FriendId): Friend {
  const group = document.createElementNS(SVG, 'g')
  group.innerHTML = `<g data-gear=""></g><g class="companion"><circle cy="-30" r="26" fill="transparent"/>${figureMarkup(id)}</g>`
  return {
    id, group, x: 0, y: 0, platform: null, state: 'resting', pastime: 'stand', secondsLeft: 0, then: null, goalX: 0, pace: 1,
    flight: null, fallSpeed: 0, facing: id === 'kevin' ? 1 : -1, stride: 0, hop: 0, blinkIn: 3, item: id === 'leon' ? 'board' : null,
  }
}

const PASTIME_POSES: Record<Pastime, (pose: Pose, time: number) => void> = {
  stand: () => {},
  sit: (pose, time) => {
    const swing = Math.sin(time * 3) * 4
    pose.leftFoot = { x: 5 + swing, y: -5 }
    pose.rightFoot = { x: 5 - swing, y: -5 }
  },
  eat: (pose, time) => {
    pose.stretchY = 1 + Math.sin(time * 8) * 0.03
  },
  nap: (pose, time) => {
    pose.eyelids = SHUT
    pose.stretchY = 0.9 + Math.sin(time * 1.6) * 0.04
    pose.lean = 8
  },
  note: (pose, time) => {
    pose.look = { x: Math.sin(time * 7) * 1.5, y: 1.5 }
  },
  push: (pose, time) => {
    pose.lean = 12 + Math.sin(time * 24) * 4
    pose.look.x = 1.8
    pose.leftFoot.x = -7
  },
  dizzy: (pose, time) => {
    pose.look = { x: Math.cos(time * 14) * 2, y: Math.sin(time * 14) * 2 }
    pose.lean = Math.sin(time * 12) * 6
  },
}

function poseOf(friend: Friend, time: number): Pose {
  const pose = standing()
  const { state, stride, pace } = friend
  if (state === 'walking') {
    const isRunning = pace > RUNNING_PACE
    stepFeet(pose, stride, isRunning ? 10 : 6, 3)
    pose.lean = Math.sin(stride) * 4 + (isRunning ? 7 : 0)
    pose.look.x = 1.8
  } else if (state === 'flying') {
    pose.leftFoot.x = Math.sin(time * 10) * 5
    pose.rightFoot.x = -pose.leftFoot.x
    pose.lean = friend.id === 'leon' ? Math.sin(time * 4) * 8 : 0
  } else if (state === 'held') {
    poseHeld(pose, time)
  } else if (state === 'falling') {
    pose.stretchX = 0.9
    pose.stretchY = 1.15
  } else {
    pose.stretchY = 1 + Math.sin(time * 2.2) * 0.02
    pose.look.x = Math.sin(time * 0.8) * 1.7
    PASTIME_POSES[friend.pastime](pose, time)
  }
  pose.hop += friend.hop
  if (friend.blinkIn < 0) pose.eyelids = SHUT
  return pose
}

/** Keeps a friend's drawing in step with what they are doing. */
export function createFriendDrawing(friend: Friend): (time: number, scale: number) => void {
  const person = friend.group.querySelector('.companion')
  const gear = friend.group.querySelector('[data-gear]')
  const figure = new Figure(friend.group, friend.id)
  let drawnItem: Good | null = null
  let drawnGear = ''

  return (time, scale) => {
    const { id, state, x, y, facing, flight, item, platform } = friend
    const pose = poseOf(friend, time)
    const depth = state === 'resting' && friend.pastime === 'sit' ? SIT_DEPTH[id] : 0
    // Kevin somersaults. Leon floats up on a balloon and down under an umbrella.
    const turn = flight && id === 'kevin' ? flight.progress * 360 : 0
    const wantedGear = flight && id === 'leon' ? (platform && platform.top < flight.fromY ? BALLOON : UMBRELLA) : ''
    figure.pose(pose)
    friend.group.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale})`)
    person?.setAttribute('transform', `translate(0 ${depth}) scale(${facing} 1) rotate(${turn.toFixed(1)} 0 -34)`)
    if (gear && drawnGear !== wantedGear) gear.innerHTML = wantedGear
    drawnGear = wantedGear
    if (!figure.item) return
    if (drawnItem !== item) figure.item.innerHTML = item ? GOODS[item] : ''
    drawnItem = item
    figure.item.setAttribute('transform', id === 'kevin' ? `translate(15 ${-34 - pose.hop})` : `translate(20 ${-24 - pose.hop})`)
  }
}
