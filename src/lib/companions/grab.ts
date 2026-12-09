import type { Point } from '../living/outline'

interface GrabHandlers {
  onLift: () => void
  onMove: (at: Point) => void
  /** `speed` is how fast it was thrown, per second. */
  onDrop: (speed: Point) => void
  onTap: (at: Point) => void
}

const DRAG_DISTANCE = 6
const REMEMBERED_MOVES = 5
const STILL_AFTER_MS = 90
const MIN_THROW_SECONDS = 0.016

/** Tap, or pick up and throw. `locate` turns an event into a spot on the page. */
export function makeGrabbable(element: SVGElement, locate: (event: PointerEvent) => Point, { onLift, onMove, onDrop, onTap }: GrabHandlers, signal: AbortSignal): void {
  let start: Point | null = null
  let lifted = false
  let moves: { at: Point; time: number }[] = []

  function throwSpeed(now: number): Point {
    const [first, last] = [moves[0], moves[moves.length - 1]]
    if (!first || now - last.time > STILL_AFTER_MS) return { x: 0, y: 0 }
    const seconds = Math.max(MIN_THROW_SECONDS, (last.time - first.time) / 1000)
    return { x: (last.at.x - first.at.x) / seconds, y: (last.at.y - first.at.y) / seconds }
  }

  function release(event: PointerEvent): void {
    if (!start) return
    start = null
    if (lifted) onDrop(throwSpeed(event.timeStamp))
    else if (event.type === 'pointerup') onTap(locate(event))
  }

  element.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    start = { x: event.clientX, y: event.clientY }
    lifted = false
    moves = []
    element.setPointerCapture(event.pointerId)
  }, { signal })
  element.addEventListener('pointermove', (event) => {
    if (!start) return
    if (!lifted && Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_DISTANCE) return
    if (!lifted) onLift()
    lifted = true
    const at = locate(event)
    moves = [...moves, { at, time: event.timeStamp }].slice(-REMEMBERED_MOVES)
    onMove(at)
  }, { signal })
  element.addEventListener('pointerup', release, { signal })
  element.addEventListener('pointercancel', release, { signal })
}
