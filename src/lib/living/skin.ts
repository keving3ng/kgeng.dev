import { TOP_POINTS, type Point } from './outline'

/** One point of the panel's edge: springs back to its home and drags its neighbours along. */
interface Node {
  home: Point
  /** Home plus the current breath. */
  rest: Point
  at: Point
  speed: Point
}

export interface Pull {
  /** Where on the resting outline it was grabbed. */
  from: Point
  by: Point
}

const HOME_PULL = 0.06
const NEIGHBOUR_PULL = 0.36
const DAMPING = 0.86
const PULL_STRENGTH = 0.1
const PULL_REACH = 85
const POKE_REACH = 70
const BREATH_SPEED = 1.6
const BREATH_HEIGHT = 2.6
const RIPPLE_HEIGHT = 1.6

const nearness = (a: Point, b: Point, reach: number): number => Math.exp(-((a.x - b.x) ** 2 + (a.y - b.y) ** 2) / reach ** 2)

/** The soft edge of the page panel. Pure numbers: drawing happens elsewhere. */
export class Skin {
  private nodes: Node[] = []
  private middle = { x: 0, y: 0 }
  private width = 1
  private breathWidth = 0
  pull: Pull | null = null

  reshape(outline: Point[], breathWidth: number): void {
    this.nodes = outline.map((home) => ({ home, rest: { ...home }, at: { ...home }, speed: { x: 0, y: 0 } }))
    const xs = outline.map(({ x }) => x)
    const ys = outline.map(({ y }) => y)
    const [left, right] = [Math.min(...xs), Math.max(...xs)]
    this.middle = { x: (left + right) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
    this.width = right - left || 1
    this.breathWidth = breathWidth
  }

  get points(): Point[] {
    return this.nodes.map(({ at }) => at)
  }

  /** The spot on the resting outline closest to `target`. */
  nearestHome(target: Point): Point {
    return this.nearest(target).home
  }

  /** How far the edge near `target` is from its resting place. */
  offsetNear(target: Point): Point {
    const { at, home } = this.nearest(target)
    return { x: at.x - home.x, y: at.y - home.y }
  }

  /** Gives the edge near `target` a push. */
  poke(target: Point, push: Point): void {
    for (const { home, speed } of this.nodes) {
      const near = nearness(home, target, POKE_REACH)
      speed.x += push.x * near
      speed.y += push.y * near
    }
  }

  /** Drags the whole edge up or down a little, e.g. while scrolling. */
  sway(y: number): void {
    for (const { speed } of this.nodes) speed.y += y
  }

  /** Moves everything on by one sixtieth of a second. `time` is in seconds. */
  step(time: number): void {
    this.breathe(time)
    const forces = this.nodes.map((node, i) => this.force(node, i))
    this.nodes.forEach(({ at, speed }, i) => {
      speed.x = (speed.x + forces[i].x) * DAMPING
      speed.y = (speed.y + forces[i].y) * DAMPING
      at.x += speed.x
      at.y += speed.y
    })
  }

  private nearest(target: Point): Node {
    const distance = ({ home }: Node): number => Math.hypot(home.x - target.x, home.y - target.y)
    return this.nodes.reduce((best, node) => (distance(node) < distance(best) ? node : best))
  }

  private breathe(time: number): void {
    const breath = Math.sin(time * BREATH_SPEED)
    this.nodes.forEach(({ home, rest }, i) => {
      const ripple = i < TOP_POINTS ? Math.sin(time * 1.1 + i * 0.16) * RIPPLE_HEIGHT : 0
      rest.x = home.x + ((home.x - this.middle.x) / this.width) * breath * this.breathWidth
      rest.y = home.y + Math.sign(home.y - this.middle.y) * breath * BREATH_HEIGHT + ripple
    })
  }

  private force({ home, rest, at }: Node, i: number): Point {
    const count = this.nodes.length
    const before = this.nodes[(i + count - 1) % count]
    const after = this.nodes[(i + 1) % count]
    const towards = (axis: 'x' | 'y'): number => {
      const offset = at[axis] - rest[axis]
      const neighbours = (before.at[axis] - before.rest[axis] + after.at[axis] - after.rest[axis]) / 2
      return -offset * HOME_PULL + (neighbours - offset) * NEIGHBOUR_PULL
    }
    const grip = this.pull ? nearness(home, this.pull.from, PULL_REACH) * PULL_STRENGTH : 0
    return {
      x: towards('x') + (this.pull?.by.x ?? 0) * grip,
      y: towards('y') + (this.pull?.by.y ?? 0) * grip,
    }
  }
}
