import type { PageBody } from '../../contexts/PageContext'
import { CAST } from '../bakery/cast'
import { between, clamp, pick } from '../bakery/random'
import type { Point } from '../living/outline'
import { createFriend, type Friend, type Pastime } from './friend'
import { crookedStep, groundAt, isHill, stepMiddle, stomp, type Platform } from './ground'

/**
 * Kevin, leon and a volleyball on the homepage. Pure numbers: drawing happens elsewhere.
 * Quiet by default (Kevin's call): one of them moves at a time, with long rests. Kevin follows once
 * you stop scrolling. Leon comes to straighten crooked letters. The ball and speech only react to touch.
 */

/** The part of the page on screen. */
export interface Screen {
  top: number
  height: number
  width: number
  pageHeight: number
}

export interface Ball extends Point {
  speed: Point
  platform: Platform | null
  turn: number
  held: boolean
}

export const BALL_RADIUS = 15
const GRAVITY = 1300
const EDGE = 12
const HEADROOM = 46
const FOOTROOM = 24
const SCROLL_REST_SECONDS = 2.5
const PERSONAL_SPACE = 40
const HAND_HEIGHT = 56
const HIT_REACH = 30
const RALLY_LENGTH = 8
const LOST_SECONDS = 1
const MAX_THROW: Point = { x: 630, y: 770 }
const SPEED = { kevin: 120, leon: 78 }
/**
 * Rests that decide how often a friend starts something new (seconds, as [min, max] or exact).
 * Kevin asked for about half as many switches as before (SITE-57), so these are twice the old ones.
 * Reactions to touches and leon's quick letter fix keep their own short timings.
 */
const PASTIME_SECONDS: [number, number] = [18, 30]
const EATING_SECONDS = 8
const PAUSE_SECONDS: [number, number] = [12, 24]
const SETTLE_SECONDS: [number, number] = [4, 8]
const RECHECK_SECONDS = 2
const ARRIVAL_SECONDS = { kevin: 12, leon: 20 }
const KEVIN_LINES = ['hi!', 'is this in the half marathon plan?', 'what did i come in here for?', 'throw me the ball.']
const FIXING_LINES = ['who did that?', 'no. straight.', 'every time.']

export class Company {
  readonly kevin = createFriend('kevin')
  readonly leon = createFriend('leon')
  readonly friends = [this.kevin, this.leon]
  readonly ball: Ball = { x: 0, y: 0, speed: { x: 0, y: 0 }, platform: null, turn: 0, held: false }
  scale = 1
  onSpeak: (friend: Friend, line: string) => void = () => {}
  /** The ball hit the side of the page. */
  onBounce: (side: 'left' | 'right', speed: number) => void = () => {}
  private platforms: Platform[] = []
  private screen: Screen = { top: 0, height: 0, width: 0, pageHeight: 0 }
  private sinceScroll = SCROLL_REST_SECONDS
  /** Hits the friends will still return. */
  private rally = 0
  /** Keep-ups in the current rally: touches while the ball is in the air. */
  private hits = 0
  /** The ball was in the air when it was picked up, so throwing it counts as a keep-up. */
  private wasLiftedFromAir = false
  private lostFor = 0

  constructor(private readonly body: PageBody) {}

  get ballIsLoose(): boolean {
    return !this.ball.platform && !this.ball.held
  }

  /** The page changed shape: everybody keeps their heading. */
  setGround(platforms: Platform[], screen: Screen): void {
    this.platforms = platforms
    this.screen = screen
    this.scale = screen.width < 560 ? 0.8 : 0.95
    const same = (old: Platform | null): Platform | null => platforms.find(({ element }) => element === old?.element) ?? null
    this.ball.platform = same(this.ball.platform)
    const isLost = this.friends.some((friend) => !same(friend.platform))
    this.friends.forEach((friend) => {
      friend.platform = same(friend.platform)
      if (friend.platform && friend.state !== 'held' && friend.state !== 'falling') this.standOn(friend, friend.platform, friend.x)
    })
    if (isLost) this.arrive()
  }

  scrolled(screen: Screen): void {
    this.screen = screen
    this.sinceScroll = 0
  }

  greet(friend: Friend): void {
    friend.hop = 24
    this.onSpeak(friend, pick(friend === this.leon ? CAST.leon.lines : KEVIN_LINES))
  }

  pickUp(friend: Friend): void {
    this.calm(friend)
    friend.state = 'held'
  }

  drop(friend: Friend): void {
    friend.state = 'falling'
    friend.fallSpeed = 0
  }

  /** A letter was tapped. If that left it crooked, leon is on it. */
  letterKnocked(): void {
    if (this.leon.state !== 'resting' || this.leon.pastime === 'push') return
    this.leon.then = null
    this.leon.secondsLeft = Math.min(this.leon.secondsLeft, 0.5)
  }

  /** Somebody grabbed the ball. */
  liftBall(): void {
    this.wasLiftedFromAir = this.ballIsLoose
    this.ball.held = true
    this.ball.platform = null
  }

  /** A touch on a ball in the air is a keep-up; a throw from the ground starts a new count. */
  throwBall(speed: Point): void {
    const isInAir = this.ball.held ? this.wasLiftedFromAir : this.ballIsLoose
    this.hits = isInAir ? this.hits + 1 : 0
    this.ball.held = false
    this.ball.platform = null
    this.ball.speed = { x: clamp(speed.x * 0.7, -MAX_THROW.x, MAX_THROW.x), y: clamp(speed.y * 0.7, -MAX_THROW.y, MAX_THROW.y) }
    this.rally = RALLY_LENGTH
    this.callKevin()
  }

  tick(seconds: number): void {
    if (this.platforms.length === 0) return
    this.sinceScroll += seconds
    this.friends.forEach((friend) => this.tickFriend(friend, seconds))
    if (!this.ball.held) this.tickBall(seconds)
  }

  private isOnScreen({ top }: Platform): boolean {
    return top > this.screen.top + HEADROOM && top < this.screen.top + this.screen.height - FOOTROOM
  }

  private ground(platform: Platform, x: number): number {
    return groundAt(platform, x, this.body)
  }

  private standOn(friend: Friend, platform: Platform, x: number): void {
    friend.platform = platform
    friend.x = clamp(x, platform.left + EDGE, platform.right - EDGE)
    friend.y = this.ground(platform, friend.x)
    if (friend.state !== 'resting') this.rest(friend, 'stand', between(...SETTLE_SECONDS))
  }

  private arrive(): void {
    const first = this.platforms.find((platform) => platform.top > this.screen.top + FOOTROOM) ?? this.platforms[0]
    if (!first) return
    const next = this.platforms[this.platforms.indexOf(first) + 1]
    const along = ({ left, right }: Platform, share: number): number => left + (right - left) * share
    this.standOn(this.kevin, first, along(first, 0.3))
    this.rest(this.kevin, 'sit', ARRIVAL_SECONDS.kevin)
    const leonsPlace = next && !isHill(next) ? next : first
    this.standOn(this.leon, leonsPlace, along(leonsPlace, 0.78))
    this.rest(this.leon, 'stand', ARRIVAL_SECONDS.leon)
    this.placeBall(first, along(first, 0.54))
  }

  private placeBall(platform: Platform, x: number): void {
    this.ball.platform = platform
    this.ball.x = clamp(x, platform.left + EDGE, platform.right - EDGE)
    this.ball.y = this.ground(platform, this.ball.x) - BALL_RADIUS
    this.ball.speed = { x: 0, y: 0 }
    this.hits = 0
    this.rally = 0
  }

  private calm(friend: Friend): void {
    friend.then = null
    friend.flight = null
    friend.item = friend.id === 'leon' ? 'board' : null
  }

  private rest(friend: Friend, pastime: Pastime, seconds: number, then: (() => void) | null = null): void {
    this.calm(friend)
    friend.state = 'resting'
    friend.pastime = pastime
    friend.secondsLeft = seconds
    friend.then = then
  }

  private walkTo(friend: Friend, x: number, pace: number, then: (() => void) | null = null): void {
    if (!friend.platform) return
    this.calm(friend)
    friend.goalX = clamp(x, friend.platform.left + EDGE, friend.platform.right - EDGE)
    friend.state = 'walking'
    friend.pace = pace
    friend.then = then
  }

  private flyTo(friend: Friend, platform: Platform): void {
    const toX = between(platform.left + EDGE, platform.right - EDGE)
    const isFar = Math.abs(platform.top - friend.y) > this.screen.height * 1.1
    this.calm(friend)
    if (isFar) {
      friend.x = toX
      friend.y = this.screen.top - 20
    }
    const distance = Math.abs(platform.top - friend.y)
    const seconds = friend === this.kevin ? 0.75 + distance / 900 : 1.1 + distance / 420
    friend.state = 'flying'
    friend.facing = toX < friend.x ? -1 : 1
    friend.platform = platform
    friend.flight = { fromX: friend.x, fromY: friend.y, toX, progress: 0, seconds }
  }

  private decide(friend: Friend): void {
    const onScreen = this.platforms.filter((platform) => this.isOnScreen(platform))
    const other = friend === this.kevin ? this.leon : this.kevin
    if (friend === this.leon && this.fixLetter(onScreen)) return
    if (other.state !== 'resting' || this.sinceScroll < SCROLL_REST_SECONDS || onScreen.length === 0) return this.rest(friend, friend.pastime, RECHECK_SECONDS)
    if (friend.platform && onScreen.includes(friend.platform)) return this.amble(friend, other)
    if (friend === this.kevin) this.flyTo(friend, onScreen.find(isHill) ?? onScreen[0])
    else this.rest(friend, 'stand', RECHECK_SECONDS)
  }

  /** A crooked letter bothers leon until it is straight. */
  private fixLetter(onScreen: Platform[]): boolean {
    const crooked = onScreen.filter((platform) => crookedStep(platform, this.body))
    const here = crooked.find((platform) => platform === this.leon.platform)
    if (!here) {
      if (crooked[0]) this.flyTo(this.leon, crooked[0])
      return crooked.length > 0
    }
    const step = crookedStep(here, this.body)
    if (!step) return false
    const side = this.leon.x > stepMiddle(step) ? 1 : -1
    this.walkTo(this.leon, stepMiddle(step) + side * 20, 1.7, () => {
      this.leon.facing = side === 1 ? -1 : 1
      if (Math.random() < 0.6) this.onSpeak(this.leon, pick(FIXING_LINES))
      this.rest(this.leon, 'push', 0.8, () => {
        this.body.letters?.straighten(step.element)
        this.rest(this.leon, 'stand', between(...PAUSE_SECONDS))
      })
    })
    return true
  }

  private amble(friend: Friend, other: Friend): void {
    if (!friend.platform) return
    const wanted = friend.x + pick([-1, 1]) * between(40, 130)
    const isTaken = other.platform === friend.platform && Math.abs(wanted - other.x) < PERSONAL_SPACE
    const x = isTaken ? other.x + (wanted < other.x ? -PERSONAL_SPACE : PERSONAL_SPACE) : wanted
    const pastime = pick<Pastime>(friend === this.leon ? ['note', 'sit', 'stand'] : ['sit', 'sit', 'eat', 'nap'])
    this.walkTo(friend, x, 0.7, () => {
      this.rest(friend, pastime, pastime === 'eat' ? EATING_SECONDS : between(...PASTIME_SECONDS))
      if (pastime === 'eat') friend.item = pick(['mug', 'croissant'])
    })
  }

  private tickFriend(friend: Friend, seconds: number): void {
    friend.blinkIn = friend.blinkIn < -0.12 ? between(2, 6) : friend.blinkIn - seconds
    friend.hop *= Math.exp(-seconds * 6)
    if (friend.state === 'held' || !friend.platform) return
    if (friend.state === 'flying') return this.fly(friend, friend.platform, seconds)
    if (friend.state === 'falling') return this.fall(friend, seconds)
    if (friend.state === 'walking') this.walk(friend, friend.platform, seconds)
    else this.wait(friend, seconds)
    if (friend.state === 'walking' || friend.state === 'resting') friend.y += (this.ground(friend.platform, friend.x) - friend.y) * Math.min(1, seconds * 20)
  }

  private fly(friend: Friend, platform: Platform, seconds: number): void {
    const { flight } = friend
    if (!flight) return this.rest(friend, 'stand', 1)
    flight.progress = Math.min(1, flight.progress + seconds / flight.seconds)
    const { progress, fromX, fromY, toX } = flight
    const ground = this.ground(platform, toX)
    const isKevin = friend === this.kevin
    const ease = isKevin ? progress : progress * progress * (3 - 2 * progress)
    friend.x = fromX + (toX - fromX) * progress
    friend.y = fromY + (ground - fromY) * ease - (isKevin ? Math.sin(progress * Math.PI) * 60 : 0)
    if (progress < 1) return
    stomp(platform, toX, isKevin ? 8 : 4, this.body)
    this.rest(friend, 'stand', crookedStep(platform, this.body) ? 0.4 : between(...PAUSE_SECONDS))
  }

  private fall(friend: Friend, seconds: number): void {
    const before = friend.y
    friend.fallSpeed += GRAVITY * seconds
    friend.y += friend.fallSpeed * seconds
    const landing = this.platforms.find((platform) => this.crosses(platform, friend.x, before, friend.y))
    if (landing) {
      friend.platform = landing
      friend.y = this.ground(landing, friend.x)
      stomp(landing, friend.x, 9, this.body)
      return this.rest(friend, 'dizzy', 1)
    }
    if (friend.y < this.screen.top + this.screen.height + 60 && friend.y < this.screen.pageHeight) return
    this.flyTo(friend, this.platforms.find((platform) => this.isOnScreen(platform)) ?? this.platforms[0])
  }

  /** Whether something falling from `before` to `after` lands on it. */
  private crosses(platform: Platform, x: number, before: number, after: number): boolean {
    if (x < platform.left - 6 || x > platform.right + 6) return false
    const ground = this.ground(platform, x)
    return after >= ground && (isHill(platform) || before <= ground + 3)
  }

  private walk(friend: Friend, platform: Platform, seconds: number): void {
    const distance = SPEED[friend.id] * this.scale * friend.pace * seconds
    const gap = friend.goalX - friend.x
    if (Math.abs(gap) > distance) {
      friend.facing = gap > 0 ? 1 : -1
      friend.x += friend.facing * distance
      const before = Math.floor(friend.stride / Math.PI)
      friend.stride += distance * 0.16
      if (Math.floor(friend.stride / Math.PI) !== before) stomp(platform, friend.x, 1.4, this.body)
      return
    }
    friend.x = friend.goalX
    const then = friend.then
    this.rest(friend, 'stand', between(...PAUSE_SECONDS))
    then?.()
  }

  private wait(friend: Friend, seconds: number): void {
    friend.secondsLeft -= seconds
    if (friend.secondsLeft > 0) return
    const then = friend.then
    friend.then = null
    if (then) then()
    else this.decide(friend)
  }

  /** You touched the ball, so kevin comes running. */
  private callKevin(): void {
    const below = this.platforms.filter((platform) => this.isOnScreen(platform) && platform.top > this.ball.y - 20)
    const isBusy = this.kevin.state === 'held' || this.kevin.state === 'flying' || this.kevin.state === 'falling'
    if (isBusy) return
    if (below[0] && below[0] !== this.kevin.platform) this.flyTo(this.kevin, below[0])
    else this.rest(this.kevin, 'stand', 1.2)
  }

  private tickBall(seconds: number): void {
    if (this.findLostBall(seconds)) return
    if (this.ball.platform) return this.rollBall(this.ball.platform, seconds)
    const before = this.ball.y
    const { ball } = this
    ball.speed.y += GRAVITY * seconds
    ball.x += ball.speed.x * seconds
    ball.y += ball.speed.y * seconds
    ball.turn += ball.speed.x * seconds * 2.5
    this.bounceOffSides()
    if (ball.speed.y <= 0) return
    if (this.rally > 0 && this.friends.some((friend) => this.tryToHit(friend, before))) return
    const platform = this.platforms.find((p) => this.crosses(p, ball.x, before + BALL_RADIUS, ball.y + BALL_RADIUS))
    if (platform) this.bounceOn(platform)
    ball.y = Math.min(ball.y, this.screen.pageHeight - BALL_RADIUS)
  }

  /** Out of sight for a moment: kevin has brought it along. */
  private findLostBall(seconds: number): boolean {
    const isSeen = this.ball.y > this.screen.top - 160 && this.ball.y < this.screen.top + this.screen.height + 10
    this.lostFor = isSeen ? 0 : this.lostFor + seconds
    const { platform, state, x } = this.kevin
    if (this.lostFor < LOST_SECONDS || !platform || state !== 'resting' || !this.isOnScreen(platform)) return false
    this.lostFor = 0
    this.placeBall(platform, x + 34)
    return true
  }

  private rollBall(platform: Platform, seconds: number): void {
    const { ball } = this
    if (Math.abs(ball.speed.x) > 8) {
      ball.x += ball.speed.x * seconds
      ball.turn += ball.speed.x * seconds * 3.8
      ball.speed.x *= Math.exp(-seconds * 1.6)
    } else {
      ball.speed.x = 0
    }
    if (ball.x < platform.left - 4 || ball.x > platform.right + 4) {
      ball.platform = null
      return
    }
    ball.y += (this.ground(platform, ball.x) - BALL_RADIUS - ball.y) * Math.min(1, seconds * 18)
  }

  private bounceOffSides(): void {
    const { ball, screen } = this
    if (ball.x >= BALL_RADIUS && ball.x <= screen.width - BALL_RADIUS) return
    this.onBounce(ball.x < BALL_RADIUS ? 'left' : 'right', ball.speed.x)
    ball.x = clamp(ball.x, BALL_RADIUS, screen.width - BALL_RADIUS)
    ball.speed.x *= -0.7
  }

  /** The ball touched the ground: the keep-ups are over. */
  private endKeepUps(platform: Platform): void {
    if (this.hits > 2) this.onSpeak(this.leon.platform === platform ? this.leon : this.kevin, `${this.hits} in a row.`)
    this.hits = 0
  }

  private bounceOn(platform: Platform): void {
    const { ball } = this
    this.endKeepUps(platform)
    stomp(platform, ball.x, Math.min(9, ball.speed.y / 75), this.body)
    ball.y = this.ground(platform, ball.x) - BALL_RADIUS
    ball.speed.x = ball.speed.x * 0.86 + between(-14, 14)
    if (ball.speed.y > 130) {
      ball.speed.y *= -0.58
      return
    }
    ball.speed.y = 0
    ball.platform = platform
    this.rally = 0
  }

  /** Runs under the ball, and hits it back up. Returns true on a hit. */
  private tryToHit(friend: Friend, before: number): boolean {
    const { ball } = this
    const { platform, state } = friend
    if (!platform || (state !== 'resting' && state !== 'walking')) return false
    const hand = friend.y - HAND_HEIGHT * this.scale
    if (before < hand && ball.y >= hand && Math.abs(ball.x - friend.x) < HIT_REACH) {
      this.hit(friend, platform)
      return true
    }
    const seconds = (hand - ball.y) / Math.max(120, ball.speed.y)
    const landsAt = ball.x + ball.speed.x * seconds
    const isReachable = seconds > 0 && seconds < 0.7 && landsAt > platform.left - 10 && landsAt < platform.right + 10
    const isNearest = this.friends.every((f) => f === friend || f.platform !== platform || Math.abs(landsAt - friend.x) <= Math.abs(landsAt - f.x))
    if (isReachable && isNearest && Math.abs(landsAt - friend.x) > EDGE) this.walkTo(friend, landsAt, 2.5)
    return false
  }

  private hit(friend: Friend, platform: Platform): void {
    const mate = this.friends.find((f) => f !== friend && f.platform === platform && f.state === 'resting')
    const aim = clamp(mate ? mate.x : friend.x + between(-70, 70), platform.left + 20, platform.right - 20)
    const up = between(430, 490)
    this.ball.x = friend.x
    this.ball.y = friend.y - HAND_HEIGHT * this.scale
    this.ball.speed = { x: (aim - friend.x) / ((2 * up) / GRAVITY), y: -up }
    this.rest(friend, 'stand', 0.5)
    friend.hop = 14
    this.rally -= 1
    this.hits += 1
  }
}
