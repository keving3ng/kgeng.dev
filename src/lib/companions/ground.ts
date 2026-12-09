import type { PageBody } from '../../contexts/PageContext'

/** What the companions stand on: the first line of every squashy heading, and the hill. Positions are inside the scrolling page. */

interface Step {
  element: HTMLElement
  left: number
  right: number
  top: number
}

export interface Platform {
  element: Element
  left: number
  right: number
  /** Its highest point. */
  top: number
  /** One per letter. Empty for the hill. */
  steps: Step[]
  /** Only for the hill. */
  height: number
}

const LETTER_GIVE = 14
const FEET_IN = 2
const SAME_LINE = 8

const middle = ({ left, right }: Step): number => (left + right) / 2

export function measureHeadings(panel: HTMLElement): Platform[] {
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return []
  return Array.from(panel.querySelectorAll('h1, h2')).flatMap((heading): Platform[] => {
    const letters = Array.from(heading.querySelectorAll<HTMLElement>('[data-letter]'))
    if (letters.length === 0) return []
    const { fontSize, fontFamily } = getComputedStyle(heading)
    context.font = `${fontSize} ${fontFamily}`
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = context.measureText('x')
    // offsetTop and offsetLeft ignore tilting and squashing, unlike getBoundingClientRect.
    const firstLine = letters.filter((letter) => Math.abs(letter.offsetTop - letters[0].offsetTop) < SAME_LINE)
    const steps = firstLine.map((element): Step => {
      const baseline = element.offsetTop + (element.offsetHeight - ascent - descent) / 2 + ascent
      const top = baseline - context.measureText(element.textContent ?? '').actualBoundingBoxAscent + FEET_IN
      return { element, left: element.offsetLeft, right: element.offsetLeft + element.offsetWidth, top }
    })
    return [{ element: heading, left: steps[0].left, right: steps[steps.length - 1].right, top: Math.min(...steps.map(({ top }) => top)), steps, height: 0 }]
  })
}

export function measureHill(panel: HTMLElement): Platform[] {
  const hill = panel.querySelector('[data-hill]')
  if (!hill) return []
  const [box, frame] = [hill.getBoundingClientRect(), panel.getBoundingClientRect()]
  const left = box.left - frame.left
  return [{ element: hill, left, right: left + box.width, top: box.top - frame.top + panel.scrollTop, steps: [], height: box.height }]
}

export const isHill = ({ steps }: Platform): boolean => steps.length === 0

/** The letter under `x`, or null on the hill. */
export function stepAt({ steps }: Platform, x: number): Step | null {
  return steps.reduce<Step | null>((best, step) => (!best || Math.abs(middle(step) - x) < Math.abs(middle(best) - x) ? step : best), null)
}

const positionOn = ({ left, right }: Platform, x: number): number => (x - left) / (right - left)

export function groundAt(platform: Platform, x: number, body: PageBody): number {
  const step = stepAt(platform, x)
  if (step) return step.top + (body.letters?.pressOf(step.element) ?? 0) * LETTER_GIVE
  return platform.top + (1 - (body.hill?.heightAt(positionOn(platform, x)) ?? 0)) * platform.height + FEET_IN
}

/** Squashes the ground at `x`. */
export function stomp(platform: Platform, x: number, speed: number, body: PageBody): void {
  const step = stepAt(platform, x)
  if (step) body.letters?.press(step.element, speed)
  else if (speed > 3) body.hill?.dent(positionOn(platform, x))
}

export const crookedStep = (platform: Platform, body: PageBody): Step | null => platform.steps.find(({ element }) => body.letters?.isCrooked(element)) ?? null

export const stepMiddle = middle
