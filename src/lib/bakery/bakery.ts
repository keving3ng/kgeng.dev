import type { SceneId } from '../../config/scenes'
import type { Point } from '../living/outline'
import { planBuilding, roomAt, FLOOR, ROOM_WIDTH, type RoomId } from './building'
import { buildingView, closeUp, columnsFor, fly, glide, roomView, startFlight, type Flight, type StageSize, type View } from './camera'
import type { CharacterId } from './cast'
import { Crew } from './crew'
import { aboveHead, Drawing } from './drawing'
import type { BakeryNews } from './live'
import type { Person } from './person'
import { between, clamp, pick } from './random'
import type { Whereabouts } from './status'
import { playToy } from './toys'
import { windowScene } from './scenes'
import { hourNow, skyAt } from './sky'

/** `window` is the small one beside the page. `building` is the whole bakery. */
export type BakeryView = 'window' | 'building'
export type BakeryTarget = { kind: 'room'; id: RoomId } | { kind: 'person'; id: CharacterId }

export interface BakeryParts {
  wall: HTMLElement
  stage: HTMLElement
  back: SVGSVGElement
  front: SVGSVGElement
  bubble: HTMLElement
}

export interface BakeryEvents {
  /** A room or person was tapped. */
  onPick: (target: BakeryTarget) => void
}

export interface Bakery {
  setView: (view: BakeryView) => void
  setScene: (scene: SceneId) => void
  setNews: (news: BakeryNews) => void
  setStill: (still: boolean) => void
  /** Moves the camera closer to something, or back out. */
  lookAt: (target: BakeryTarget | null) => void
  /** Where everybody is in the drawing, right now. */
  whereabouts: () => Whereabouts[]
  stop: () => void
}

const MAX_FRAME_SECONDS = 0.05
/** The small window only needs half the frames. */
const WINDOW_FRAME_MS = 30
/** Nobody is touching anything: save their battery until they do. */
const REST_AFTER_MS: Record<BakeryView, number> = { window: 60_000, building: 300_000 }
const DRAG_DISTANCE = 7
const BUBBLE_MARGIN = 6
const BUBBLE_TAIL_MARGIN = 16
const SKY_EVERY_MS = 60_000
const SIDE_CARD_MIN_WIDTH = 768
const SIDE_CARD_WIDTH = 380
const BOTTOM_CARD_SHARE = 0.5
/** A closed bakery is closed for the night, whatever the time. */
const MIDNIGHT = 0
/** Lets everybody find something to do before the curtain opens. */
const WARM_UP_SECONDS = 25

/** Opens the bakery inside `parts`. */
export function startBakery({ wall, stage, back, front, bubble }: BakeryParts, events: BakeryEvents, first: { view: BakeryView; scene: SceneId; still: boolean }): Bakery {
  const listeners = new AbortController()
  const { signal } = listeners
  const wallSize = (): StageSize => ({ width: wall.clientWidth, height: wall.clientHeight })
  let building = planBuilding(columnsFor(wallSize()))
  const crew = new Crew(building)
  const drawing = new Drawing({ back, front }, crew, building)
  const camera: View = { x: 0, y: 0, scale: 1 }
  let { view, scene, still } = first
  let news: BakeryNews = { open: true, working: new Set(), shipped: [] }
  let target: BakeryTarget | null = null
  /** A trip to (or back out from) something that was clicked, holding on to `heldOn` the whole way. */
  let flight: { trip: Flight; heldOn: BakeryTarget } | null = null
  let speech: { person: Person; secondsLeft: number } | null = null
  let quietFor = between(4, 8)
  let time = 0
  let frame = 0
  let lastFrame = 0
  let lastTouch = performance.now()
  let stageCorner: Point = { x: 0, y: 0 }
  let laidOut: StageSize = { width: 0, height: 0 }

  const stageSize = (): StageSize => ({ width: stage.clientWidth, height: stage.clientHeight })
  const currentRoom = (): RoomId => windowScene(scene, news.working).room

  function positionOf(thing: BakeryTarget): Point {
    if (thing.kind === 'person' && crew.person(thing.id).state !== 'away') {
      const { x, y } = crew.person(thing.id)
      return { x, y: y - FLOOR / 3 }
    }
    const { x, y } = building.rooms[thing.kind === 'room' ? thing.id : 'dock']
    return { x: x + ROOM_WIDTH / 2, y: y + FLOOR / 2 }
  }

  function cameraGoal(): View {
    const size = stageSize()
    if (view === 'window') return roomView(building, currentRoom(), size)
    if (!target) return buildingView(building, size)
    const isWide = size.width >= SIDE_CARD_MIN_WIDTH
    return closeUp(building, positionOf(target), {
      width: size.width - (isWide ? SIDE_CARD_WIDTH : 0),
      height: size.height * (isWide ? 1 : BOTTOM_CARD_SHARE),
    })
  }

  function paintSky(): void {
    const hour = news.open ? hourNow() : MIDNIGHT
    const { sky, hills, dark } = skyAt(hour)
    stage.style.setProperty('--bakery-sky', sky)
    stage.style.setProperty('--bakery-hills', hills)
    stage.toggleAttribute('data-dark', dark)
  }

  function drawBubble(): void {
    bubble.hidden = speech === null
    if (!speech) return
    const head = aboveHead(speech.person)
    const [x, y] = [(head.x - camera.x) * camera.scale, (head.y - camera.y) * camera.scale]
    const left = clamp(x - bubble.offsetWidth / 2, BUBBLE_MARGIN, Math.max(BUBBLE_MARGIN, stage.clientWidth - bubble.offsetWidth - BUBBLE_MARGIN))
    bubble.style.setProperty('--tail', `${clamp(x - left, BUBBLE_TAIL_MARGIN, bubble.offsetWidth - BUBBLE_TAIL_MARGIN)}px`)
    bubble.style.transform = `translate(${left.toFixed(0)}px, ${Math.max(4, y - bubble.offsetHeight).toFixed(0)}px)`
  }

  function draw(): void {
    drawing.aim(camera.x, camera.y, camera.scale)
    drawing.draw(time)
    drawBubble()
  }

  function tickSpeech(seconds: number): void {
    if (speech) {
      speech.secondsLeft -= seconds
      if (speech.secondsLeft <= 0) speech = null
      return
    }
    if (view === 'window' || !crew.open) return
    quietFor -= seconds
    if (quietFor > 0) return
    const speakers = crew.people.filter(({ state, activity }) => state === 'busy' && activity !== 'nap')
    if (speakers.length > 0) speak(pick(speakers), null)
  }

  function onFrame(now: number): void {
    frame = 0
    if (now - lastTouch > REST_AFTER_MS[view]) return
    const elapsed = now - lastFrame
    frame = requestAnimationFrame(onFrame)
    if (view === 'window' && elapsed < WINDOW_FRAME_MS) return
    lastFrame = now
    const seconds = clamp(elapsed / 1000, 0, MAX_FRAME_SECONDS)
    time += seconds
    crew.tick(seconds)
    tickSpeech(seconds)
    if (flight && !fly(camera, flight.trip, cameraGoal(), positionOf(flight.heldOn), seconds)) flight = null
    if (!flight) glide(camera, cameraGoal(), seconds)
    draw()
  }

  function wake(): void {
    lastTouch = performance.now()
    if (still) return snap()
    if (frame !== 0 || document.hidden) return
    lastFrame = lastTouch
    frame = requestAnimationFrame(onFrame)
  }

  function sleep(): void {
    cancelAnimationFrame(frame)
    frame = 0
  }

  /** Straight to the final picture. */
  function snap(): void {
    flight = null
    Object.assign(camera, cameraGoal())
    draw()
  }

  function layout(): void {
    const { width, height } = stageSize()
    if (width === 0 || height === 0) return
    laidOut = { width, height }
    const columns = columnsFor(wallSize())
    if (columns !== building.columns) {
      building = planBuilding(columns)
      crew.moveTo(building)
    }
    drawing.build(building)
    drawing.sizeLabels(buildingView(building, stageSize()).scale)
    drawing.hangClosedSign(view === 'window' ? currentRoom() : null)
    const box = stage.getBoundingClientRect()
    // Keep the picture where it was on screen, so switching views zooms instead of jumping.
    camera.x += (box.left - stageCorner.x) / camera.scale
    camera.y += (box.top - stageCorner.y) / camera.scale
    stageCorner = { x: box.left, y: box.top }
  }

  function speak(person: Person, line: string | null): void {
    if (still || (crew.onStage && !crew.onStage.includes(person))) return
    const text = line ?? pick(person.character.lines)
    bubble.textContent = text
    speech = { person, secondsLeft: 2.6 + text.length * 0.03 }
    quietFor = between(8, 14)
  }

  function applyNews(): void {
    crew.setOpen(news.open)
    crew.setWorking(news.working)
    if (view === 'window') crew.playScene(windowScene(scene, news.working))
    drawing.hangClosedSign(view === 'window' ? currentRoom() : null)
    paintSky()
  }

  function enterView(): void {
    speech = null
    if (view === 'window') crew.playScene(windowScene(scene, news.working))
    else crew.leaveScene()
  }

  function pointFrom(event: PointerEvent): Point {
    const box = stage.getBoundingClientRect()
    return { x: (event.clientX - box.left) / camera.scale + camera.x, y: (event.clientY - box.top) / camera.scale + camera.y }
  }

  /** Tap somebody to say hello, or pick them up and drop them somewhere else. */
  function makeTouchable(person: Person): void {
    const group = drawing.groupOf(person)
    let start: Point | null = null
    if (!group) return

    function letGo(event: PointerEvent): void {
      if (!start) return
      start = null
      if (person.state === 'held') crew.drop(person)
      else if (event.type === 'pointerup') tap()
      wake()
    }
    function tap(): void {
      if (view === 'building') events.onPick({ kind: 'person', id: person.id })
      else if (!still) crew.greet(person)
    }
    group.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return
      start = { x: event.clientX, y: event.clientY }
      group.setPointerCapture(event.pointerId)
    }, { signal })
    group.addEventListener('pointermove', (event) => {
      if (!start || still) return
      const isDragging = person.state === 'held' || Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_DISTANCE
      if (!isDragging) return
      if (person.state !== 'held') {
        crew.pickUp(person)
        drawing.bringToFront(person)
        group.setPointerCapture(event.pointerId)
      }
      crew.carry(person, pointFrom(event))
      wake()
    }, { signal })
    group.addEventListener('pointerup', letGo, { signal })
    group.addEventListener('pointercancel', letGo, { signal })
  }

  function pickRoom(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return
    const toyElement = event.target.closest('[data-toy]')
    if (toyElement) return playToy(toyElement)
    const id = event.target.closest('[data-room]')?.getAttribute('data-room')
    if (id) events.onPick({ kind: 'room', id: id as RoomId })
  }

  crew.onSpeak = speak
  for (let i = 0; i < WARM_UP_SECONDS / MAX_FRAME_SECONDS; i++) crew.tick(MAX_FRAME_SECONDS)
  crew.people.forEach(makeTouchable)
  enterView()
  layout()
  paintSky()
  snap()
  wake()

  const resizing = new ResizeObserver(() => {
    const { width, height } = stageSize()
    if (width === laidOut.width && height === laidOut.height) return
    layout()
    snap()
  })
  resizing.observe(stage)
  const skyTimer = window.setInterval(paintSky, SKY_EVERY_MS)
  back.addEventListener('click', pickRoom, { signal })
  window.addEventListener('pointermove', wake, { signal, passive: true })
  window.addEventListener('pointerdown', wake, { signal, passive: true })
  window.addEventListener('keydown', wake, { signal })
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()), { signal })

  return {
    setView: (next) => {
      if (next === view) return
      view = next
      target = null
      flight = null
      enterView()
      layout()
      wake()
    },
    setScene: (next) => {
      if (next === scene) return
      scene = next
      if (view !== 'window') return
      enterView()
      drawing.hangClosedSign(currentRoom())
      wake()
    },
    setNews: (next) => {
      const isSameCrew = next.open === news.open && [...next.working].join() === [...news.working].join()
      news = next
      crew.addDeliveries(next.shipped)
      if (!isSameCrew) applyNews()
      draw()
    },
    setStill: (next) => {
      still = next
      speech = null
      sleep()
      wake()
    },
    lookAt: (next) => {
      const heldOn = next ?? target
      target = next
      flight = heldOn && view === 'building' ? { trip: startFlight(camera, cameraGoal(), positionOf(heldOn)), heldOn } : null
      if (next?.kind === 'person' && !still) crew.person(next.id).hop = 12
      wake()
    },
    whereabouts: () => crew.people.map(({ id, state, activity, x, y, room }) => ({
      id, state, activity, place: roomAt(building, { x, y: y - FLOOR / 2 }), headingTo: room, driving: id === 'keg' && !crew.truck.isHome,
    })),
    stop: () => {
      listeners.abort()
      resizing.disconnect()
      window.clearInterval(skyTimer)
      sleep()
    },
  }
}
