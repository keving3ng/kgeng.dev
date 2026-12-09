import { PARAPET, ROOM_HEIGHT, ROOM_WIDTH, TOWER_WIDTH, type Building, type Storey } from './building'

/** The outside of the bakery, which depends on how the house is laid out. */

const tree = (x: number, ground: number, scale: number, colour: string): string =>
  `<g transform="translate(${x} ${ground}) scale(${scale})"><path d="M-5 0v-60H5V0z" fill="#57233f"/><g fill="${colour}"><circle cy="-92" r="46"/><circle cx="-24" cy="-66" r="30"/><circle cx="26" cy="-64" r="32"/></g></g>`

export function surroundings({ ground, width }: Building): string {
  const hills = `M-4000 ${ground}V${ground - 164}Q-900 ${ground - 374}-300 ${ground - 144}T600 ${ground - 184}T1700 ${ground - 164}T6000 ${ground - 134}V${ground}z`
  return `<path class="bakery-hills" d="${hills}"/>
${tree(-90, ground, 1.5, '#2f8f6b')}${tree(-250, ground, 1.1, '#3fa57a')}${tree(-420, ground, 1.7, '#2f8f6b')}
${tree(width + 110, ground, 1.3, '#3fa57a')}${tree(width + 280, ground, 1.7, '#2f8f6b')}${tree(width + 470, ground, 1.1, '#3fa57a')}
<path d="M-4000 ${ground}H6000v3000H-4000z" fill="#5c5674"/><path d="M-4000 ${ground}H6000v7H-4000z" fill="#b9b2c9"/><path d="M-4000 ${ground + 22}H6000" stroke="#ffe9a8" stroke-width="4" stroke-dasharray="34 26"/>`
}

const WALL = 10
/** The walls and the parapet of one floor. Floors are drawn bottom first, so a floor on top hides the parapet under it. */
function storeyWalls({ top, left, right }: Storey, isBasement: boolean): string {
  const [x, width, height] = [left - WALL, right - left + WALL * 2, ROOM_HEIGHT + WALL * 2 + PARAPET - WALL]
  if (isBasement) return `<rect x="${x}" y="${top - WALL}" width="${width}" height="${ROOM_HEIGHT + WALL * 2}" fill="#3a2440"/><rect x="${x}" y="${top - WALL}" width="${width}" height="${ROOM_HEIGHT + WALL * 2}" fill="url(#bakery-brick)"/>`
  const parapet = `<path d="M${x} ${top - PARAPET}h${width}v8H${x}z" fill="#fff6ea"/><path d="M${x - 8} ${top - PARAPET - 4}h${width + 16}v6H${x - 8}z" fill="#6b2b57"/>`
  return `<rect x="${x}" y="${top - PARAPET}" width="${width}" height="${height}" fill="#f4a3b5"/>${parapet}`
}

/** A pointed roof over the attic, with a round window and a flag. */
function gable({ top, left, right }: Storey): string {
  const middle = (left + right) / 2
  const eave = top - PARAPET
  const peak = eave - 118
  return `<path d="M${left - 34} ${eave + 2}L${middle} ${peak}L${right + 34} ${eave + 2}z" fill="#6b2b57"/><path d="M${left - 6} ${eave}L${middle} ${peak + 26}L${right + 6} ${eave}z" fill="#f4a3b5"/>
<circle cx="${middle}" cy="${eave - 42}" r="20" fill="#ffd873"/><path d="M${middle} ${eave - 62}v40M${middle - 20} ${eave - 42}h40" stroke="#6b2b57" stroke-width="4"/>
<path d="M${middle} ${peak}v-30" stroke="#6b2b57" stroke-width="3"/><path d="M${middle} ${peak - 30}l26 9-26 9z" fill="#ffd873"/>`
}

/** The lift shaft: guide rails, a ledge at every floor, and the winding wheel up top. */
function liftShaft({ shaft, tower, floorLevels }: Building): string {
  const left = shaft - TOWER_WIDTH / 2
  const rails = `<path d="M${left + 8} ${tower.top + 8}V${tower.bottom}M${left + TOWER_WIDTH - 8} ${tower.top + 8}V${tower.bottom}" stroke="#57233f" stroke-width="4"/>`
  const ledges = floorLevels.map((level) => `<path d="M${left} ${level + 9}h${TOWER_WIDTH}" stroke="#57233f" stroke-width="3"/><path d="M${left + TOWER_WIDTH} ${level}v-64" stroke="#ffd873" stroke-width="3"/>`).join('')
  const wheel = `<circle cx="${shaft}" cy="${tower.top - 16}" r="15" fill="#2a1636" stroke="#ffd873" stroke-width="4"/><path d="M${shaft - 9} ${tower.top - 16}h18M${shaft} ${tower.top - 25}v18" stroke="#ffd873" stroke-width="2.5"/>`
  const cap = `<path d="M${left - 10} ${tower.top}h${TOWER_WIDTH + 20}v-8H${left - 10}z" fill="#6b2b57"/>`
  return `<rect x="${left - WALL}" y="${tower.top}" width="${TOWER_WIDTH + WALL * 2}" height="${tower.bottom - tower.top + WALL}" fill="#6b2b57"/>
<rect x="${left}" y="${tower.top + 8}" width="${TOWER_WIDTH}" height="${tower.bottom - tower.top - 8}" fill="#2a1636"/>${rails}${ledges}${cap}${wheel}`
}

/** On wide screens the shop sign stands on the second floor's roof, past the court. */
function sign({ columns, rooms, storeys }: Building): string {
  if (columns !== 4) return ''
  const roof = storeys[1]
  const x = (rooms.court.x + ROOM_WIDTH + roof.right) / 2
  const y = roof.top - PARAPET - 4
  return `<path d="M${x - 140} ${y}v-20M${x + 140} ${y}v-20" stroke="#6b2b57" stroke-width="6"/><text x="${x}" y="${y - 24}" font-size="62" text-anchor="middle" fill="#6b2b57" class="font-display">kevin geng</text>`
}

export function shell(building: Building): string {
  const { storeys, gable: attic } = building
  const basement = storeys[storeys.length - 1]
  const floors = storeys.slice(0, -1)
  const walls = [...floors].reverse().map((storey) => storeyWalls(storey, false)).join('')
  return `${storeyWalls(basement, true)}${walls}${attic ? gable(attic) : ''}${liftShaft(building)}${sign(building)}`
}
