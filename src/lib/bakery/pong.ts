import type { Point } from '../living/outline'

/**
 * A game of ping pong between the two players in the ping pong room, in room coordinates.
 * The ball goes back and forth, bouncing once on each side of the table. Now and then a player misses:
 * the ball bounces on the floor, the other player scores, and the one who missed serves next.
 */

export type Side = 0 | 1

export interface PongFrame {
  ball: Point
  score: [number, number]
  /** Who is swinging their paddle right now. */
  swinging: [boolean, boolean]
}

interface Flight {
  from: Point
  to: Point
  height: number
  seconds: number
  /** Set on the first flight after a paddle hits the ball. */
  hitBy?: Side
}

/** Where each player's paddle meets the ball. */
export const PADDLE_X: Record<Side, number> = { 0: 68, 1: 232 }
export const PADDLE_Y = 124
const TABLE_TOP = 118
const FLOOR_Y = 150
/** Where the ball lands on each side's half of the table. */
const BOUNCE_X: Record<Side, number> = { 0: 122, 1: 178 }
const NEAR_BOUNCE_X: Record<Side, number> = { 0: 100, 1: 200 }
const MISS_X: Record<Side, number> = { 0: 22, 1: 278 }
const MIN_HITS = 2
const MAX_HITS = 9
const GAME_POINTS = 11
const SWING_SECONDS = 0.18
const PAUSE_SECONDS = 0.9

const other = (side: Side): Side => (side === 0 ? 1 : 0)
const paddle = (side: Side): Point => ({ x: PADDLE_X[side], y: PADDLE_Y })
const onTable = (x: number): Point => ({ x, y: TABLE_TOP })
const flight = (from: Point, to: Point, height: number, seconds: number, hitBy?: Side): Flight => ({ from, to, height, seconds, hitBy })

/** The ball's way from one paddle, over the net, to the other. */
function shot(from: Side): Flight[] {
  const to = other(from)
  return [flight(paddle(from), onTable(BOUNCE_X[to]), 18, 0.32, from), flight(onTable(BOUNCE_X[to]), paddle(to), 14, 0.24)]
}

/** A serve bounces on the server's own side first. */
function serve(from: Side): Flight[] {
  const to = other(from)
  return [
    flight(paddle(from), onTable(NEAR_BOUNCE_X[from]), 6, 0.18, from),
    flight(onTable(NEAR_BOUNCE_X[from]), onTable(BOUNCE_X[to]), 16, 0.3),
    flight(onTable(BOUNCE_X[to]), paddle(to), 14, 0.24),
  ]
}

/** The last shot gets past the other player and bounces away across the floor. */
function miss(from: Side): Flight[] {
  const to = other(from)
  const away = to === 1 ? 1 : -1
  const floor = (x: number): Point => ({ x, y: FLOOR_Y })
  return [
    flight(paddle(from), onTable(BOUNCE_X[to]), 18, 0.32, from),
    flight(onTable(BOUNCE_X[to]), floor(MISS_X[to]), 30, 0.42),
    flight(floor(MISS_X[to]), floor(MISS_X[to] + away * 10), 10, 0.22),
    flight(floor(MISS_X[to] + away * 10), floor(MISS_X[to] + away * 16), 4, 0.14),
  ]
}

/** Every flight of one point, served by `server`. Returns the flights and who wins the point. */
export function playPoint(server: Side, random: () => number): { flights: Flight[]; winner: Side } {
  const hits = MIN_HITS + Math.floor(random() * (MAX_HITS - MIN_HITS + 1))
  const flights = serve(server)
  let hitter = other(server)
  // The serve and the shot that gets past are two of the hits.
  for (let i = 2; i < hits; i++) {
    flights.push(...shot(hitter))
    hitter = other(hitter)
  }
  flights.push(...miss(hitter))
  return { flights, winner: hitter }
}

const arc = (from: Point, to: Point, progress: number, height: number): Point => ({
  x: from.x + (to.x - from.x) * progress,
  y: from.y + (to.y - from.y) * progress - Math.sin(progress * Math.PI) * height,
})

export class PongMatch {
  private score: [number, number] = [0, 0]
  private server: Side = 0
  private flights: Flight[] = []
  private winner: Side = 0
  private index = 0
  private elapsed = 0
  private pause = 0
  private sinceHit: [number, number] = [Infinity, Infinity]

  constructor(private readonly random: () => number = Math.random) {
    this.startPoint()
  }

  /** A new game, from love all. */
  reset(): void {
    this.score = [0, 0]
    this.server = 0
    this.pause = 0
    this.startPoint()
  }

  step(seconds: number): PongFrame {
    this.sinceHit = [this.sinceHit[0] + seconds, this.sinceHit[1] + seconds]
    if (this.pause > 0) this.waitBetweenPoints(seconds)
    else this.fly(seconds)
    return this.frame()
  }

  private startPoint(): void {
    const point = playPoint(this.server, this.random)
    this.flights = point.flights
    this.winner = point.winner
    this.index = 0
    this.elapsed = 0
    this.noteHit(this.flights[0])
  }

  private fly(seconds: number): void {
    this.elapsed += seconds
    while (this.pause === 0 && this.elapsed >= this.flights[this.index].seconds) {
      this.elapsed -= this.flights[this.index].seconds
      this.index += 1
      if (this.index < this.flights.length) this.noteHit(this.flights[this.index])
      else this.endPoint()
    }
  }

  private endPoint(): void {
    this.index = this.flights.length - 1
    this.elapsed = this.flights[this.index].seconds
    this.score[this.winner] += 1
    this.server = other(this.winner)
    this.pause = PAUSE_SECONDS
  }

  private waitBetweenPoints(seconds: number): void {
    this.pause = Math.max(0, this.pause - seconds)
    if (this.pause > 0) return
    if (Math.max(...this.score) >= GAME_POINTS) this.score = [0, 0]
    this.startPoint()
  }

  private noteHit(next: Flight): void {
    if (next.hitBy !== undefined) this.sinceHit[next.hitBy] = 0
  }

  private frame(): PongFrame {
    const now = this.flights[this.index]
    return {
      ball: arc(now.from, now.to, Math.min(1, this.elapsed / now.seconds), now.height),
      score: [this.score[0], this.score[1]],
      swinging: [this.sinceHit[0] < SWING_SECONDS, this.sinceHit[1] < SWING_SECONDS],
    }
  }
}
