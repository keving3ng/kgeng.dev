import { createLoop, stepSquash, type Squash } from './spring'

interface Letter extends Squash {
  tilt: number
  wantedTilt: number
}

const KNOCK_SPEED = 6
const BRUSH_SPEED = 2.5
const STRAIGHTEN_SPEED = 3
const MIN_TILT = 13
const EXTRA_TILT = 7
const TILT_EASE = 12

function transformOf({ press, tilt }: Letter): string {
  if (press === 0 && tilt === 0) return ''
  return `rotate(${tilt.toFixed(1)}deg) scale(${(1 + press * 0.25).toFixed(3)}, ${(1 - press * 0.6).toFixed(3)})`
}

function stepTilt(letter: Letter, seconds: number): boolean {
  letter.tilt += (letter.wantedTilt - letter.tilt) * Math.min(1, seconds * TILT_EASE)
  if (Math.abs(letter.wantedTilt - letter.tilt) > 0.1) return true
  letter.tilt = letter.wantedTilt
  return false
}

const letterFrom = (event: Event): HTMLElement | null =>
  event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-letter]') : null

export interface Letters {
  /** Squashes a letter, e.g. when somebody steps on it. */
  press: (element: HTMLElement, speed: number) => void
  /** How far a letter is squashed right now. 0 is not at all. */
  pressOf: (element: HTMLElement) => number
  isCrooked: (element: HTMLElement) => boolean
  straighten: (element: HTMLElement) => void
  stop: () => void
}

/** Letters squash under the mouse, and get knocked crooked or straight when tapped. */
export function startLetters(root: HTMLElement): Letters {
  const listeners = new AbortController()
  const letters = new Map<HTMLElement, Letter>()
  const moving = new Set<HTMLElement>()

  const loop = createLoop((seconds) => {
    for (const element of moving) {
      const letter = letters.get(element)
      if (!letter) continue
      const squashing = stepSquash(letter, seconds)
      const tilting = stepTilt(letter, seconds)
      element.style.transform = transformOf(letter)
      if (!squashing && !tilting) moving.delete(element)
    }
    return moving.size > 0
  })

  function push(element: HTMLElement, speed: number): Letter {
    const letter = letters.get(element) ?? { press: 0, speed: 0, tilt: 0, wantedTilt: 0 }
    letter.speed += speed
    letters.set(element, letter)
    moving.add(element)
    loop.start()
    return letter
  }

  function brush(event: PointerEvent): void {
    const element = letterFrom(event)
    if (element && event.pointerType === 'mouse') push(element, BRUSH_SPEED)
  }

  function knock(event: MouseEvent): void {
    const element = letterFrom(event)
    if (!element) return
    const letter = push(element, KNOCK_SPEED)
    const direction = Math.random() < 0.5 ? -1 : 1
    letter.wantedTilt = letter.wantedTilt === 0 ? direction * (MIN_TILT + Math.random() * EXTRA_TILT) : 0
  }

  root.addEventListener('pointerover', brush, { signal: listeners.signal })
  root.addEventListener('click', knock, { signal: listeners.signal })

  return {
    press: push,
    pressOf: (element) => letters.get(element)?.press ?? 0,
    isCrooked: (element) => (letters.get(element)?.wantedTilt ?? 0) !== 0,
    straighten: (element) => {
      push(element, STRAIGHTEN_SPEED).wantedTilt = 0
    },
    stop: () => {
      listeners.abort()
      loop.stop()
      letters.forEach((_, element) => {
        element.style.transform = ''
      })
    },
  }
}
