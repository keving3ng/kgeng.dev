import { CAST, type Character, type CharacterId } from './cast'
import { HATS } from './hats'

/** Draws and poses one little person. Feet are at 0 0. */

const INK = '#2a1636'
const BODY_BOTTOM = 9
const KEVIN_EYE_HEIGHT = -53

const MOUTHS: Record<Character['mouth'], string> = {
  flat: 'M-3 0h6',
  smile: 'M-4-1q4 4 8 0',
  wave: 'M-5 0q2.5-3 5 0t5 0',
  open: 'M-3-1h6q0 5-3 5t-3-5z',
}

const shadow = (radius: number): string => `<ellipse rx="${radius}" ry="3" fill="${INK}" opacity=".2"/>`
const leg = (part: string, colour: string, width: number): string =>
  `<path data-part="${part}" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`

const KEVIN = `${shadow(13)}${leg('left', '#2c3a73', 7)}${leg('right', '#2c3a73', 7)}
<g data-part="body"><rect x="-11" y="-46" width="22" height="30" rx="9" fill="#fff"/><path d="M-6-38h12v21H-6z" fill="#ff5a4d"/>
<circle cy="-56" r="12" fill="#f2c096"/><path d="M-13-55c-4-18 28-21 26-3-8 0-13-2-17-5-1 5-4 7-9 8z" fill="${INK}"/>
<g data-part="eyes"><g data-part="pupils" fill="${INK}"><circle cx="-4" r="1.8"/><circle cx="5" r="1.8"/></g></g>
<path d="M-3-48q3.5 3 7 0" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/></g><g data-part="item"></g>`

function roundPerson({ halfWidth: w, halfHeight: h, colour, shade, mouth, hat }: Character): string {
  const middle = -(BODY_BOTTOM + h)
  const shine = `cx="${-w * 0.4}" cy="${middle - h * 0.5}" rx="${w * 0.28}" ry="${h * 0.17}"`
  return `${shadow(w * 0.9)}${leg('left', shade, 5)}${leg('right', shade, 5)}
<g data-part="body"><ellipse cy="${middle}" rx="${w}" ry="${h}" fill="${colour}"/><ellipse ${shine} fill="#fff" opacity=".38" transform="rotate(-28 ${-w * 0.4} ${middle - h * 0.5})"/>
<g transform="translate(0 ${middle - h * 0.12})"><g data-part="eyes"><g fill="#fff"><circle cx="-6" r="5"/><circle cx="6" r="5"/></g><g data-part="pupils" fill="${INK}"><circle cx="-6" r="2.5"/><circle cx="6" r="2.5"/></g></g>
<path d="${MOUTHS[mouth]}" transform="translate(0 9)" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" fill="${mouth === 'open' ? INK : 'none'}"/>
<g fill="#ff5a4d" opacity=".35"><circle cx="-11" cy="6.5" r="2.3"/><circle cx="11" cy="6.5" r="2.3"/></g></g>
<g transform="translate(0 ${middle - h})">${hat ? HATS[hat] : ''}</g></g><g data-part="item"></g>`
}

export const figureMarkup = (id: CharacterId): string => (id === 'kevin' ? KEVIN : roundPerson(CAST[id]))

/** How tall somebody is, hat included. */
export const heightOf = (id: CharacterId): number => (id === 'kevin' ? 72 : 30 + CAST[id].halfHeight * 2)

/** How far each foot is from standing: x forwards, y up. */
export interface Pose {
  leftFoot: { x: number; y: number }
  rightFoot: { x: number; y: number }
  stretchX: number
  stretchY: number
  /** Degrees. */
  lean: number
  hop: number
  /** 1 is open. */
  eyelids: number
  look: { x: number; y: number }
}

export const standing = (): Pose => ({
  leftFoot: { x: 0, y: 0 },
  rightFoot: { x: 0, y: 0 },
  stretchX: 1,
  stretchY: 1,
  lean: 0,
  hop: 0,
  eyelids: 1,
  look: { x: 0, y: 0 },
})

/** Swings the legs. `stride` is an angle that keeps growing while walking. */
export function stepFeet(pose: Pose, stride: number, length: number, bounce: number): void {
  const swing = Math.sin(stride) * length
  const raise = Math.cos(stride) * length * 0.7
  pose.leftFoot = { x: swing, y: Math.max(0, raise) }
  pose.rightFoot = { x: -swing, y: Math.max(0, -raise) }
  pose.hop = Math.abs(Math.sin(stride)) * bounce
}

export class Figure {
  private readonly parts: Map<string, Element>
  private readonly isKevin: boolean

  /** `group` must already hold `figureMarkup(id)`. */
  constructor(group: Element, id: CharacterId) {
    this.parts = new Map(Array.from(group.querySelectorAll('[data-part]'), (part) => [part.getAttribute('data-part') ?? '', part]))
    this.isKevin = id === 'kevin'
  }

  get item(): Element | undefined {
    return this.parts.get('item')
  }

  pose({ leftFoot, rightFoot, stretchX, stretchY, lean, hop, eyelids, look }: Pose): void {
    const [hip, gap] = this.isKevin ? [20, 4] : [11, 6]
    const legPath = (side: number, foot: { x: number; y: number }): string =>
      `M${side * gap} ${(-hip - hop).toFixed(1)}L${(side * gap + foot.x).toFixed(1)} ${(-2 - foot.y).toFixed(1)}h3`
    const eyes = this.isKevin ? `translate(0 ${KEVIN_EYE_HEIGHT}) ` : ''
    this.parts.get('left')?.setAttribute('d', legPath(-1, leftFoot))
    this.parts.get('right')?.setAttribute('d', legPath(1, rightFoot))
    this.parts.get('body')?.setAttribute(
      'transform',
      `translate(0 ${(-hop).toFixed(1)}) rotate(${lean.toFixed(1)} 0 -8) translate(0 -9) scale(${stretchX.toFixed(3)} ${stretchY.toFixed(3)}) translate(0 9)`,
    )
    this.parts.get('eyes')?.setAttribute('transform', `${eyes}scale(1 ${eyelids.toFixed(2)})`)
    this.parts.get('pupils')?.setAttribute('transform', `translate(${look.x.toFixed(1)} ${look.y.toFixed(1)})`)
  }
}
