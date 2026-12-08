import type { Point } from './outline'

const PUPIL_TRAVEL = 4.4
const FULL_LOOK_DISTANCE = 90
const LOOK_SPEED = 11
const BLINK_SPEED = 7
const SHUT = 0.1
const EYE_GAP = 1.2
/** The eyes are drawn with this radius, then scaled. */
const DRAWN_RADIUS = 10

/** Two eyes that follow whatever is going on, and wander when nothing is. */
export class Eyes {
  centre: Point = { x: 0, y: 0 }
  radius = DRAWN_RADIUS
  private look: Point = { x: -0.5, y: 0.5 }
  private target: Point | null = null
  private targetSeconds = 0
  private blink = 0
  private nextBlink = 3

  lookAt(target: Point, seconds: number): void {
    this.target = target
    this.targetSeconds = seconds
  }

  shut(): void {
    this.blink = 1
  }

  tick(seconds: number, time: number): void {
    this.tickBlink(seconds)
    this.targetSeconds -= seconds
    if (this.targetSeconds < 0) this.target = null

    const wander = { x: this.centre.x + Math.sin(time * 0.5) * 160 - 60, y: this.centre.y + 130 }
    const { x, y } = this.target ?? wander
    const [dx, dy] = [x - this.centre.x, y - this.centre.y]
    const distance = Math.hypot(dx, dy) || 1
    const reach = Math.min(1, distance / FULL_LOOK_DISTANCE) / distance
    const ease = Math.min(1, seconds * LOOK_SPEED)
    this.look.x += (dx * reach - this.look.x) * ease
    this.look.y += (dy * reach - this.look.y) * ease
  }

  /** `offset` keeps the eyes stuck to the skin as it moves. */
  draw(eyes: SVGGElement[], offset: Point): void {
    const scale = this.radius / DRAWN_RADIUS
    const lid = Math.max(SHUT, 1 - this.blink)
    eyes.forEach((eye, i) => {
      const x = this.centre.x + offset.x + (i === 0 ? -1 : 1) * this.radius * EYE_GAP
      const y = this.centre.y + offset.y
      eye.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale} ${(scale * lid).toFixed(3)})`)
      const pupil = `translate(${(this.look.x * PUPIL_TRAVEL).toFixed(1)} ${(this.look.y * PUPIL_TRAVEL).toFixed(1)})`
      eye.lastElementChild?.setAttribute('transform', pupil)
    })
  }

  private tickBlink(seconds: number): void {
    this.blink = Math.max(0, this.blink - seconds * BLINK_SPEED)
    this.nextBlink -= seconds
    if (this.nextBlink > 0) return
    this.nextBlink = 2 + Math.random() * 4
    this.blink = 1
  }
}
