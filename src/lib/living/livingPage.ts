import { Eyes } from './eyes'
import { panelOutline, smoothPath, type Point } from './outline'
import { Skin } from './skin'

export interface LivingPageParts {
  /** Positions are measured from this element's top left corner. */
  wall: HTMLElement
  panel: HTMLElement
  flesh: SVGPathElement
  /** Invisible, thick copy of the edge that can be grabbed. */
  rim: SVGPathElement
  eyes: SVGGElement[]
}

/** With this much wall above the panel, the eyes sit on a head that pokes up. Otherwise they go in the corner. Set by .page-panel in index.css. */
const HEAD_ROOM = 40
const HEAD_POSITION = 0.78
const STEP_SECONDS = 1 / 60
const MAX_FRAME_SECONDS = 0.05
/** Breathing is slow, so it only needs half the frames. */
const IDLE_FRAME_MS = 30
const LIVELY_MS = 1500
/** Nobody is touching the page: save their battery until they do. */
const REST_AFTER_MS = 60_000
const MAX_PULL = 170
const TAP_DISTANCE = 6
const TAP_PUSH = 9
const MAX_SCROLL_SWAY = 60
const SCROLL_SWAY = 0.03

const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value))

export interface LivingPage {
  /** Pushes the edge near a point on screen. */
  poke: (at: Point, push: Point) => void
  lookAt: (at: Point, seconds: number) => void
  stop: () => void
}

/** Brings the page panel to life. With `still`, draws it once per resize and nothing moves. */
export function startLivingPage({ wall, panel, flesh, rim, eyes: eyeElements }: LivingPageParts, still: boolean): LivingPage {
  const skin = new Skin()
  const eyes = new Eyes()
  const listeners = new AbortController()
  const { signal } = listeners
  let frame = 0
  let time = 0
  let owed = 0
  let lastFrame = 0
  let lastTouch = performance.now()
  let lastScroll = panel.scrollTop
  let grabbedAt: Point | null = null

  function layout(): void {
    const floating = panel.offsetTop + panel.offsetHeight < wall.clientHeight - 1
    const margin = floating ? 8 : 2
    const top = panel.offsetTop - margin
    const right = panel.offsetLeft + panel.offsetWidth + margin
    const headX = panel.offsetTop >= HEAD_ROOM ? panel.offsetLeft + panel.offsetWidth * HEAD_POSITION : null
    const outline = panelOutline({
      left: panel.offsetLeft - margin,
      top,
      right,
      // Off the bottom of the screen on phones, so no gap shows while it breathes.
      bottom: floating ? panel.offsetTop + panel.offsetHeight + margin : wall.clientHeight + 50,
      radius: floating ? 46 : 28,
      headX,
    })
    skin.reshape(outline, floating ? 7 : 2)
    eyes.centre = headX === null ? { x: right - 58, y: top + 50 } : { x: headX, y: top - 13 }
    eyes.radius = headX === null ? 14 : 10.5
    draw()
  }

  function draw(): void {
    const path = smoothPath(skin.points)
    flesh.setAttribute('d', path)
    rim.setAttribute('d', path)
    eyes.draw(eyeElements, skin.offsetNear(eyes.centre))
  }

  function advance(seconds: number): void {
    time += seconds
    owed += seconds
    for (; owed >= STEP_SECONDS; owed -= STEP_SECONDS) skin.step(time)
    eyes.tick(seconds, time)
    draw()
  }

  function onFrame(now: number): void {
    const sinceTouch = now - lastTouch
    if (sinceTouch > REST_AFTER_MS && !skin.pull) {
      frame = 0
      return
    }
    frame = requestAnimationFrame(onFrame)
    const elapsed = now - lastFrame
    if (elapsed < IDLE_FRAME_MS && sinceTouch > LIVELY_MS && !skin.pull) return
    lastFrame = now
    advance(Math.min(MAX_FRAME_SECONDS, Math.max(0, elapsed / 1000)))
  }

  function wake(): void {
    lastTouch = performance.now()
    if (frame !== 0 || document.hidden) return
    lastFrame = lastTouch
    frame = requestAnimationFrame(onFrame)
  }

  function sleep(): void {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function fromScreen({ x, y }: Point): Point {
    const box = wall.getBoundingClientRect()
    return { x: x - box.left, y: y - box.top }
  }

  function pointFrom(event: PointerEvent): Point {
    return fromScreen({ x: event.clientX, y: event.clientY })
  }

  function grab(event: PointerEvent): void {
    if (event.button !== 0) return
    rim.setPointerCapture(event.pointerId)
    grabbedAt = pointFrom(event)
    skin.pull = { from: skin.nearestHome(grabbedAt), by: { x: 0, y: 0 } }
    eyes.shut()
  }

  function drag(event: PointerEvent): void {
    if (!skin.pull || !grabbedAt) return
    const { x, y } = pointFrom(event)
    skin.pull.by = { x: clamp(x - grabbedAt.x, MAX_PULL), y: clamp(y - grabbedAt.y, MAX_PULL) }
  }

  function letGo(): void {
    if (skin.pull && Math.hypot(skin.pull.by.x, skin.pull.by.y) < TAP_DISTANCE) skin.poke(skin.pull.from, { x: 0, y: TAP_PUSH })
    skin.pull = null
  }

  function watchPointer(event: PointerEvent): void {
    eyes.lookAt(pointFrom(event), 2.5)
    wake()
  }

  function onScroll(): void {
    const moved = clamp(panel.scrollTop - lastScroll, MAX_SCROLL_SWAY)
    lastScroll = panel.scrollTop
    skin.sway(-moved * SCROLL_SWAY)
    eyes.lookAt({ x: eyes.centre.x - 60, y: eyes.centre.y + (moved > 0 ? 160 : -80) }, 0.7)
    wake()
  }

  layout()
  const resizing = new ResizeObserver(layout)
  resizing.observe(panel)
  window.addEventListener('resize', layout, { signal })
  if (!still) {
    rim.addEventListener('pointerdown', grab, { signal })
    rim.addEventListener('pointermove', drag, { signal })
    rim.addEventListener('pointerup', letGo, { signal })
    rim.addEventListener('pointercancel', letGo, { signal })
    window.addEventListener('pointermove', watchPointer, { signal, passive: true })
    window.addEventListener('pointerdown', watchPointer, { signal, passive: true })
    window.addEventListener('keydown', wake, { signal })
    panel.addEventListener('scroll', onScroll, { signal, passive: true })
    document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()), { signal })
    wake()
  }

  return {
    poke: (at, push) => skin.poke(fromScreen(at), push),
    lookAt: (at, seconds) => eyes.lookAt(fromScreen(at), seconds),
    stop: () => {
      listeners.abort()
      resizing.disconnect()
      sleep()
    },
  }
}
