import { ROOF_DECK, ROOMS_TOP, SHAFT_WIDTH, type Building } from './building'

/** The outside of the bakery, which depends on how wide it is. */

const repeat = (count: number, draw: (i: number) => string): string => Array.from({ length: Math.floor(count) }, (_, i) => draw(i)).join('')

const tower = (x: number): string => `<g transform="translate(${x} ${ROOF_DECK - 4})"><path d="M-25 0v-52h50V0z" fill="#f4a3b5"/><path d="M-32-50L0-104 32-50z" fill="#6b2b57"/><path d="M-29-50h58v6h-58z" fill="#fff6ea"/><path d="M-9-8v-18q9-12 18 0v18z" fill="#ffd873"/><path d="M0-104v-24" stroke="#6b2b57" stroke-width="3"/><path d="M0-128l24 8-24 8z" fill="#ffd873"/></g>`

const tree = (x: number, ground: number, scale: number, colour: string): string =>
  `<g transform="translate(${x} ${ground}) scale(${scale})"><path d="M-5 0v-60H5V0z" fill="#57233f"/><g fill="${colour}"><circle cy="-92" r="46"/><circle cx="-24" cy="-66" r="30"/><circle cx="26" cy="-64" r="32"/></g></g>`

export function surroundings({ ground, width }: Building): string {
  const hills = `M-4000 ${ground}V${ground - 164}Q-900 ${ground - 374}-300 ${ground - 144}T600 ${ground - 184}T1700 ${ground - 164}T6000 ${ground - 134}V${ground}z`
  return `<path class="bakery-hills" d="${hills}"/>
${tree(-90, ground, 1.5, '#2f8f6b')}${tree(-250, ground, 1.1, '#3fa57a')}${tree(-420, ground, 1.7, '#2f8f6b')}
${tree(width + 110, ground, 1.3, '#3fa57a')}${tree(width + 280, ground, 1.7, '#2f8f6b')}${tree(width + 470, ground, 1.1, '#3fa57a')}
<path d="M-4000 ${ground}H6000v3000H-4000z" fill="#5c5674"/><path d="M-4000 ${ground}H6000v7H-4000z" fill="#b9b2c9"/><path d="M-4000 ${ground + 22}H6000" stroke="#ffe9a8" stroke-width="4" stroke-dasharray="34 26"/>`
}

export function shell({ ground, width, shaft }: Building): string {
  const left = shaft - SHAFT_WIDTH / 2
  const bunting = repeat(width / 26, (i) => `<path d="M${i * 26 + 4} ${ROOMS_TOP - 70}h18a9 9 0 0 1-18 0z" fill="#e57f98"/>`)
  const rungs = repeat((ground - ROOMS_TOP) / 16, (i) => `<path d="M${shaft - 16} ${ROOMS_TOP + 2 + i * 16}h32" stroke="#743559" stroke-width="3"/>`)
  return `${tower(30)}${tower(width - 30)}<rect y="${ROOF_DECK}" width="${width}" height="${ground - ROOF_DECK}" fill="#f4a3b5"/>
<path d="M0 ${ROOF_DECK}h${width}v10H0z" fill="#fff6ea"/><path d="M-12 ${ROOF_DECK - 4}h${width + 24}v8H-12z" fill="#6b2b57"/><path d="M0 ${ROOMS_TOP - 14}h${width}v6H0z" fill="#fff6ea"/>${bunting}
<rect x="${left + 3}" y="${ROOMS_TOP - 8}" width="${SHAFT_WIDTH - 6}" height="${ground - ROOMS_TOP + 8}" fill="#57233f"/>${rungs}
<path d="M${left - 4} ${ROOF_DECK - 4}v-22q${SHAFT_WIDTH / 2 + 4}-34 ${SHAFT_WIDTH + 8} 0v22z" fill="#6b2b57"/><path d="M${shaft - 14} ${ROOF_DECK - 4}v-18q14-18 28 0v18z" fill="#ffd873"/>
<text x="${shaft}" y="${ROOMS_TOP - 23}" font-size="62" text-anchor="middle" fill="#6b2b57" class="font-display">kevin geng</text>`
}
