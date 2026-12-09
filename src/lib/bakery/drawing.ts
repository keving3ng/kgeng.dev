import type { Point } from '../living/outline'
import { FLOOR, INDOOR_ROOMS, ROOM_HEIGHT, ROOM_IDS, ROOM_WIDTH, roofOver, type Building, type RoomId } from './building'
import { RACK_SPACES, type Crew } from './crew'
import { Figure, figureMarkup, heightOf } from './figure'
import { fillGoods, GOODS } from './goods'
import type { Person } from './person'
import { PADDLE_X, PADDLE_Y, PongMatch, type PongFrame, type Side } from './pong'
import { liftHeight, poseOf } from './posing'
import { between, clamp } from './random'
import { OVEN_FIRE, PATTERNS, ROOM_ART, ROOM_FRONT_ART, TRUCK } from './roomArt'
import { shell, surroundings } from './shellArt'
import { TOYS } from './toys'

/** Draws the crew and their building into the stage. */

const SVG = 'http://www.w3.org/2000/svg'
const FIGURE_SCALE = 1.18
const LABEL_PIXELS = 12
const PUFFS = 4
/** How far along the oven its chimney comes out of the roof. */
const OVEN_FLUE = 60
const PAPER_BALLS = 7
const FLYING_GOODS = 8
/** One lift platform per rider, so two people can pass in the shaft. The first one waits at the street when nobody rides. */
const LIFT_CARS = 4
const LIFT_CAR =
  '<path data-cable="" stroke="#d9dfea" stroke-width="2"/><path d="M-27 0h54v7h-54z" fill="#ffd873"/><path d="M-27 7h54v4h-54z" fill="#b57700"/><path d="M-24 0v-80M24 0v-80" stroke="#ffd873" stroke-width="3"/><path d="M-27-82h54v6h-54z" fill="#ffd873"/>'
const STARS = 46
/** A paddle, with its face at 0 0 and its handle down towards the player's hand. */
const PADDLE = '<g><path d="M0 0l-7 10" stroke="#7a3f24" stroke-width="3.5" stroke-linecap="round"/><circle r="7" fill="#e8322b" stroke="#2a1636" stroke-width="1.5"/></g>'
const PADDLE_SWING_DEGREES = 35
const CARRIED_OVERHEAD: readonly string[] = ['dough', 'ticket']

const ROOM_LABELS: Partial<Record<RoomId, string>> = {
  founder: 'founder’s office', press: 'publishing house', gym: 'gym', leon: 'leon’s office', lunch: 'lunchroom', pong: 'ping pong',
  cafe: 'cafe', orders: 'orders', bakeA: 'bakery', oven: 'jonas, the oven', dock: 'deliveries',
}

const arc = (from: Point, to: Point, progress: number, height: number): Point => ({
  x: from.x + (to.x - from.x) * progress,
  y: from.y + (to.y - from.y) * progress - Math.sin(progress * Math.PI) * height,
})

const move = (element: Element, { x, y }: Point, more = ''): void => element.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})${more}`)
const show = (element: Element, visible: boolean): void => {
  if (visible) element.removeAttribute('display')
  else element.setAttribute('display', 'none')
}
const groups = (count: number, markup = ''): string => `<g>${markup}</g>`.repeat(count)
const roomGroup = (id: RoomId, markup: string): string => `<g data-room="${id}">${markup}</g>`

const label = (id: RoomId): string =>
  ROOM_LABELS[id] ? `<g data-label="" class="bakery-label" transform="translate(5 5)"><rect rx="4" fill="#fff"/><text fill="#2a1636" font-weight="700">${ROOM_LABELS[id]}</text></g>` : ''

const roofSpotArea = '<rect y="40" width="300" height="114" fill="transparent"/>'
const backdrop = (id: RoomId): string => roomGroup(id, `${id === 'court' || id === 'garden' ? roofSpotArea : ''}${ROOM_ART[id]}${TOYS[id] ?? ''}${label(id)}`)
const lightsOut = (id: RoomId): string => roomGroup(id, `<rect width="${ROOM_WIDTH}" height="${ROOM_HEIGHT}" fill="#140b26" opacity=".74"/>`)

const stars = (): string =>
  Array.from({ length: STARS }, () => `<circle cx="${between(0, 100).toFixed(1)}%" cy="${between(0, 60).toFixed(1)}%" r="${between(1, 2).toFixed(1)}" fill="#fff"/>`).join('')

const BACK = `<defs>${PATTERNS}</defs><g class="bakery-stars">${stars()}</g>
<g data-camera=""><g data-draw="surroundings"></g><g data-draw="shell"></g>${ROOM_IDS.map(backdrop).join('')}</g>`

const CLOSED_SIGN = '<path d="M-34-30L0-48 34-30" fill="none" stroke="#fff6ea" stroke-width="3"/><rect x="-52" y="-30" width="104" height="42" rx="8" fill="#fff6ea"/><text y="0" font-size="28" text-anchor="middle" fill="#a8330f" class="font-display">closed</text>'

const FRONT = `<g data-camera="">
${roomGroup('oven', OVEN_FIRE)}<g data-draw="truck">${TRUCK}</g>
${roomGroup('dock', `<g data-draw="rack">${groups(RACK_SPACES)}</g>`)}
<g data-draw="lifts">${groups(LIFT_CARS, LIFT_CAR)}</g>
<g data-draw="people"></g>
<g data-draw="barbell"><path d="M-26 0h52" stroke="#2a1636" stroke-width="4"/><path d="M-26-11v22M26-11v22" stroke="#2a1636" stroke-width="9" stroke-linecap="round"/></g>
${Object.entries(ROOM_FRONT_ART).map(([id, art]) => roomGroup(id as RoomId, art ?? '')).join('')}
<g data-draw="paddles">${PADDLE.repeat(2)}</g>
<circle data-draw="pong" r="4" fill="#fff"/>
<g data-draw="volleyball"><circle r="9" fill="#ffd35c"/><path d="M-9 0q9-6 18 0M0-9q-6 9 0 18" stroke="#1f5fd0" stroke-width="3" fill="none"/></g>
<g data-draw="paper">${groups(PAPER_BALLS, '<circle r="5" fill="#fff" stroke="#c9cfe0"/>')}</g>
<g data-draw="flying">${groups(FLYING_GOODS)}</g>
<g data-draw="chimney"><path d="M-18 0v-50h36V0z" fill="#b5485e"/><path d="M-23-50h46v-9h-46z" fill="#6b2b57"/><g data-draw="puffs" fill="#fff">${'<circle/>'.repeat(PUFFS)}</g></g>
<g data-draw="night">${INDOOR_ROOMS.map(lightsOut).join('')}<g data-draw="closed">${CLOSED_SIGN}</g></g></g>`

interface DrawnPerson {
  person: Person
  group: SVGGElement
  figure: Figure
  drawnItem: string | null
}

export interface StageLayers {
  back: SVGSVGElement
  front: SVGSVGElement
}

export class Drawing {
  private readonly parts = new Map<string, Element>()
  private readonly people: DrawnPerson[]
  private readonly cameras: Element[]
  private readonly rooms: Element[]
  private readonly pong = new PongMatch()
  private pongTime: number | null = null
  private shownScore = ''

  constructor(private readonly layers: StageLayers, private readonly crew: Crew, private building: Building) {
    layers.back.innerHTML = BACK
    layers.front.innerHTML = FRONT
    const all = (selector: string): Element[] => [layers.back, layers.front].flatMap((layer) => Array.from(layer.querySelectorAll(selector)))
    all('[data-draw]').forEach((part) => this.parts.set(part.getAttribute('data-draw') ?? '', part))
    this.cameras = all('[data-camera]')
    this.rooms = all('[data-room]')
    this.people = crew.people.map((person) => this.addPerson(person))
    fillGoods(layers.back)
    fillGoods(layers.front)
  }

  groupOf(person: Person): SVGGElement | null {
    return this.people.find((drawn) => drawn.person === person)?.group ?? null
  }

  bringToFront(person: Person): void {
    const group = this.groupOf(person)
    if (group) this.part('people').append(group)
  }

  build(building: Building): void {
    this.building = building
    this.part('surroundings').innerHTML = surroundings(building)
    this.part('shell').innerHTML = shell(building)
    this.rooms.forEach((group) => move(group, building.rooms[group.getAttribute('data-room') as RoomId]))
    const chimney = building.columns === 4 ? building.rooms.oven.x + OVEN_FLUE : building.rooms.founder.x + ROOM_WIDTH - OVEN_FLUE / 2
    move(this.part('chimney'), { x: chimney, y: roofOver(building, chimney) })
  }

  /** Keeps room names readable however far the camera is zoomed out. */
  sizeLabels(scale: number): void {
    const size = clamp(LABEL_PIXELS / scale, 12, 30)
    this.layers.back.querySelectorAll('[data-label]').forEach((group) => {
      const [box, text] = [group.querySelector('rect'), group.querySelector('text')]
      if (!box || !text) return
      text.setAttribute('font-size', `${size}`)
      text.setAttribute('x', `${size * 0.5}`)
      text.setAttribute('y', `${size * 1.06}`)
      box.setAttribute('width', `${text.getComputedTextLength() + size}`)
      box.setAttribute('height', `${size * 1.45}`)
    })
  }

  aim(x: number, y: number, scale: number): void {
    this.cameras.forEach((camera) => camera.setAttribute('transform', `scale(${scale}) translate(${-x} ${-y})`))
  }

  draw(time: number): void {
    this.people.forEach((drawn) => this.drawPerson(drawn, time))
    this.drawOven(time)
    this.drawGames(time)
    this.drawLooseThings()
    this.drawLifts()
    const { truck, open } = this.crew
    const dock = this.building.rooms.dock
    move(this.part('truck'), { x: dock.x + truck.x, y: dock.y + (truck.isHome ? 0 : Math.sin(time * 30)) })
    show(this.part('night'), !open)
  }

  /** Hangs the closed sign in the room being looked at, or over the front door. */
  hangClosedSign(room: RoomId | null): void {
    const { rooms } = this.building
    const at = room ? { x: rooms[room].x + ROOM_WIDTH / 2, y: rooms[room].y + ROOM_HEIGHT / 2 + 10 } : { x: rooms.cafe.x + ROOM_WIDTH / 2, y: rooms.cafe.y + 70 }
    move(this.part('closed'), at, room ? '' : ' scale(2)')
  }

  private part(name: string): Element {
    const part = this.parts.get(name)
    if (!part) throw new Error(`the bakery drawing has no ${name}`)
    return part
  }

  private addPerson(person: Person): DrawnPerson {
    const group = document.createElementNS(SVG, 'g')
    group.setAttribute('class', 'bakery-person')
    group.innerHTML = `<circle cy="-22" r="28" fill="transparent"/>${figureMarkup(person.id)}`
    this.part('people').append(group)
    return { person, group, figure: new Figure(group, person.id), drawnItem: null }
  }

  private drawPerson(drawn: DrawnPerson, time: number): void {
    const { person, group, figure } = drawn
    const { onStage } = this.crew
    const visible = person.state !== 'away' && (!onStage || onStage.includes(person))
    show(group, visible)
    if (!visible) return
    const pose = poseOf(person, time)
    figure.pose(pose)
    move(group, person, ` scale(${person.facing * FIGURE_SCALE} ${FIGURE_SCALE})`)
    if (!figure.item) return
    if (drawn.drawnItem !== person.item) {
      drawn.drawnItem = person.item
      figure.item.innerHTML = person.item ? GOODS[person.item] : ''
    }
    if (!person.item) return
    const { halfWidth, halfHeight, good } = person.character
    const overhead = CARRIED_OVERHEAD.includes(person.item) || person.item === good
    move(figure.item, overhead ? { x: 0, y: -24 - halfHeight * 2 - pose.hop } : { x: halfWidth + 3, y: -6 - halfHeight - pose.hop })
  }

  private drawOven(time: number): void {
    const heat = this.crew.ovenIsOn ? 1 : 0
    this.layers.front.querySelector('[data-glow]')?.setAttribute('opacity', (0.2 + heat * 0.65 + Math.sin(time * 9) * 0.06 * (heat + 0.5)).toFixed(2))
    show(this.part('puffs'), heat > 0)
    Array.from(this.part('puffs').children).forEach((puff, i) => {
      const rise = (time * 0.22 + i / PUFFS) % 1
      move(puff, { x: Math.sin(rise * 5 + i) * 10 + rise * 26, y: -52 - rise * 90 })
      puff.setAttribute('r', (6 + rise * 20).toFixed(1))
      puff.setAttribute('opacity', ((1 - rise) * 0.75).toFixed(2))
    })
  }

  private isPlaying(room: RoomId): boolean {
    return this.crew.people.filter((p) => p.room === room && p.state === 'busy' && p.activity === 'play').length === 2
  }

  /** A ball going back and forth between two players. */
  private drawRally(name: string, room: RoomId, time: number, secondsPerHit: number, from: Point, toX: number, height: number): void {
    const ball = this.part(name)
    const playing = this.isPlaying(room)
    show(ball, playing)
    if (!playing) return
    const corner = this.building.rooms[room]
    const beat = (time / secondsPerHit) % 2
    const ends = [{ x: corner.x + from.x, y: corner.y + from.y }, { x: corner.x + toX, y: corner.y + from.y }]
    const [start, end] = beat < 1 ? ends : [ends[1], ends[0]]
    move(ball, arc(start, end, beat % 1, height))
  }

  /** A real game when two people are at the table: the ball bounces, misses count, and the scoreboard keeps up. */
  private drawPong(time: number): void {
    const playing = this.isPlaying('pong')
    show(this.part('pong'), playing)
    show(this.part('paddles'), playing)
    if (!playing) {
      this.pongTime = null
      return
    }
    if (this.pongTime === null) this.pong.reset()
    const seconds = this.pongTime === null ? 0 : Math.min(0.1, time - this.pongTime)
    this.pongTime = time
    this.drawPongFrame(this.pong.step(seconds))
  }

  private drawPongFrame({ ball, score, swinging }: PongFrame): void {
    const corner = this.building.rooms.pong
    move(this.part('pong'), { x: corner.x + ball.x, y: corner.y + ball.y })
    Array.from(this.part('paddles').children).forEach((paddle, i) => {
      const side = i as Side
      const facing = side === 0 ? 1 : -1
      const tilt = swinging[side] ? -PADDLE_SWING_DEGREES * facing : 0
      move(paddle, { x: corner.x + PADDLE_X[side], y: corner.y + PADDLE_Y }, ` scale(${facing} 1) rotate(${tilt})`)
    })
    const shown = `${score[0]}:${score[1]}`
    if (shown === this.shownScore) return
    this.shownScore = shown
    this.part('pongscore').textContent = shown
  }

  private drawGames(time: number): void {
    this.drawPong(time)
    this.drawRally('volleyball', 'court', time, 1.25, { x: 78, y: 96 }, 222, 52)
    const { x, y } = this.building.rooms.gym
    const lifting = this.crew.people.some((p) => p.room === 'gym' && p.state === 'busy' && p.activity === 'lift')
    move(this.part('barbell'), { x: x + 222, y: y + (lifting ? 100 - liftHeight(time) * 22 : FLOOR - 9) })
  }

  /** A platform under everybody riding up or down the shaft, hanging from a cable to the top. */
  private drawLifts(): void {
    const { shaft, tower, floorLevels } = this.building
    const riders = this.crew.people.filter((person) => person.riding && person.state === 'walking')
    const parked = floorLevels[floorLevels.length - 2]
    Array.from(this.part('lifts').children).forEach((car, i) => {
      const y = riders[i]?.y ?? (i === 0 ? parked : null)
      show(car, y !== null)
      if (y === null) return
      move(car, { x: shaft, y })
      car.querySelector('[data-cable]')?.setAttribute('d', `M0 -82V${(tower.top - y).toFixed(1)}`)
    })
  }

  private drawLooseThings(): void {
    const { paper, flying, rack } = this.crew
    Array.from(this.part('paper').children).forEach((group, i) => {
      const ball = paper[i]
      const visible = ball !== undefined && !(ball.scores && ball.progress >= 1)
      show(group, visible)
      if (visible) move(group, arc(ball.from, ball.to, ball.progress, 56))
    })
    Array.from(this.part('flying').children).forEach((group, i) => {
      const thing = flying[i]
      drawGood(group, thing?.good ?? null)
      if (thing) move(group, arc(thing.from, thing.to, thing.progress, 60), ` rotate(${(thing.progress * 360).toFixed(0)}) scale(1.2)`)
    })
    Array.from(this.part('rack').children).forEach((group, i) => {
      drawGood(group, rack[i] ?? null)
      move(group, { x: 22 + (i % 6) * 18, y: 60 + Math.floor(i / 6) * 19 }, ' scale(.85)')
    })
  }
}

function drawGood(group: Element, good: keyof typeof GOODS | null): void {
  if (group.getAttribute('data-drawn') === (good ?? '')) return
  group.setAttribute('data-drawn', good ?? '')
  group.innerHTML = good ? GOODS[good] : ''
}

/** Just above somebody's head, for speech. */
export const aboveHead = (person: Person): Point => ({ x: person.x, y: person.y - heightOf(person.id) * FIGURE_SCALE })
