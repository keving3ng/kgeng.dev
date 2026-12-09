/** How far something is squashed (0 is not at all) and how fast that is changing. */
export interface Squash {
  press: number
  speed: number
}

const STIFFNESS = 260
const DAMPING = 13
const MAX_STRETCH = -0.25
const MAX_PRESS = 0.6
const MAX_FRAME_SECONDS = 0.033

/** Moves a squash on by one frame. Returns false once it has settled. */
export function stepSquash(squash: Squash, seconds: number): boolean {
  squash.speed += (-squash.press * STIFFNESS - squash.speed * DAMPING) * seconds
  squash.press = Math.max(MAX_STRETCH, Math.min(MAX_PRESS, squash.press + squash.speed * seconds))
  if (Math.abs(squash.press) > 0.002 || Math.abs(squash.speed) > 0.02) return true
  squash.press = 0
  squash.speed = 0
  return false
}

export interface Loop {
  start: () => void
  stop: () => void
}

/** Runs `tick` every frame until it returns false. */
export function createLoop(tick: (seconds: number) => boolean): Loop {
  let frame = 0
  let last = 0
  const onFrame = (now: number): void => {
    const seconds = Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - last) / 1000))
    last = now
    frame = tick(seconds) ? requestAnimationFrame(onFrame) : 0
  }
  return {
    start: () => {
      if (frame !== 0) return
      last = performance.now()
      frame = requestAnimationFrame(onFrame)
    },
    stop: () => {
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}
