const GONE_X = 1100
const GONE_SECONDS = 4
const PULL_AWAY = 260
const BACKING_UP = 1.6
const CREEP = 18

/** The delivery truck. `x` is how far it is from the dock. */
export class Truck {
  x = 0
  private state: 'home' | 'leaving' | 'gone' | 'returning' = 'home'
  private speed = 0
  private wait = 0
  private onReturn: (() => void) | null = null

  get isHome(): boolean {
    return this.state === 'home'
  }

  depart(onReturn: () => void): void {
    this.state = 'leaving'
    this.speed = 0
    this.onReturn = onReturn
  }

  tick(seconds: number): void {
    if (this.state === 'leaving') this.driveOff(seconds)
    else if (this.state === 'gone') this.waitOutside(seconds)
    else if (this.state === 'returning') this.backUp(seconds)
  }

  private driveOff(seconds: number): void {
    this.speed += PULL_AWAY * seconds
    this.x += this.speed * seconds
    if (this.x < GONE_X) return
    this.state = 'gone'
    this.wait = GONE_SECONDS
  }

  private waitOutside(seconds: number): void {
    this.wait -= seconds
    if (this.wait < 0) this.state = 'returning'
  }

  private backUp(seconds: number): void {
    this.x -= this.x * Math.min(1, seconds * BACKING_UP) + CREEP * seconds
    if (this.x > 2) return
    this.x = 0
    this.state = 'home'
    this.onReturn?.()
  }
}
