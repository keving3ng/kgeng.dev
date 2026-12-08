import type { PageBody } from '../../contexts/PageContext'
import { heightOf } from '../bakery/figure'
import { clamp } from '../bakery/random'
import type { Point } from '../living/outline'
import { BALL_RADIUS, Company, type Screen } from './company'
import { createFriendDrawing, type Friend } from './friend'
import { makeGrabbable } from './grab'
import { measureHeadings, measureHill } from './ground'

const SVG = 'http://www.w3.org/2000/svg'
const MAX_FRAME_SECONDS = 0.04
const IDLE_FRAME_MS = 30
/** Nobody is touching the page: save their battery until they do. */
const REST_AFTER_MS = 60_000
const BUBBLE_MARGIN = 6
const TAP_LIFT = -743
const TAP_SPIN = 13
const BALL = '<circle r="24" fill="transparent"/><g><circle r="15" fill="#ffd35c" stroke="#2a1636" stroke-width="2"/><path d="M-15 0q15-9 30 0M-11-10q9 12 4 24M11-10q-12 8-7 24" stroke="#1f5fd0" stroke-width="3" fill="none"/></g>'

export interface CompanionParts {
  /** The scrolling page. */
  panel: HTMLElement
  svg: SVGSVGElement
  bubble: HTMLElement
  body: PageBody
}

/** Puts Kevin, leon and the ball on the page. With `still` they just stand there. Returns a function that takes them away. */
export function startCompanions({ panel, svg, bubble, body }: CompanionParts, still: boolean): () => void {
  const company = new Company(body)
  const listeners = new AbortController()
  const { signal } = listeners
  const ballGroup = document.createElementNS(SVG, 'g')
  ballGroup.setAttribute('class', 'companion-ball')
  ballGroup.innerHTML = BALL
  svg.replaceChildren(...company.friends.map(({ group }) => group), ballGroup)
  const drawFriends = company.friends.map(createFriendDrawing)
  let speech: { friend: Friend; secondsLeft: number } | null = null
  let time = 0
  let frame = 0
  let lastFrame = 0
  let lastTouch = 0

  const screen = (): Screen => ({ top: panel.scrollTop, height: panel.clientHeight, width: panel.clientWidth, pageHeight: panel.scrollHeight })
  const toScreen = ({ x, y }: Point): Point => {
    const box = panel.getBoundingClientRect()
    return { x: box.left + x, y: box.top + y - panel.scrollTop }
  }
  const locate = (event: PointerEvent): Point => {
    const box = panel.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top + panel.scrollTop }
  }

  function measure(): void {
    company.setGround([...measureHeadings(panel), ...measureHill(panel)], screen())
    draw()
  }

  function drawBubble(): void {
    bubble.hidden = speech === null
    if (!speech) return
    const { friend } = speech
    const left = clamp(friend.x - bubble.offsetWidth / 2, BUBBLE_MARGIN, panel.clientWidth - bubble.offsetWidth - BUBBLE_MARGIN)
    const top = friend.y - heightOf(friend.id) * company.scale - bubble.offsetHeight - 8
    bubble.style.setProperty('--tail', `${friend.x - left}px`)
    bubble.style.transform = `translate(${left.toFixed(0)}px, ${top.toFixed(0)}px)`
  }

  function draw(): void {
    const { ball } = company
    drawFriends.forEach((drawFriend) => drawFriend(time, company.scale))
    ballGroup.setAttribute('transform', `translate(${ball.x.toFixed(1)} ${ball.y.toFixed(1)})`)
    ballGroup.lastElementChild?.setAttribute('transform', `rotate(${ball.turn.toFixed(0)})`)
    drawBubble()
  }

  function onFrame(now: number): void {
    const isLively = company.ballIsLoose || company.friends.some(({ state }) => state !== 'resting')
    frame = 0
    if (now - lastTouch > REST_AFTER_MS && !isLively) return
    frame = requestAnimationFrame(onFrame)
    if (!isLively && now - lastFrame < IDLE_FRAME_MS) return
    const seconds = clamp((now - lastFrame) / 1000, 0, MAX_FRAME_SECONDS)
    lastFrame = now
    time += seconds
    company.tick(seconds)
    if (company.ballIsLoose) body.skin?.lookAt(toScreen(company.ball), 0.25)
    if (speech) speech.secondsLeft -= seconds
    if (speech && speech.secondsLeft <= 0) speech = null
    draw()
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

  function makeTouchable(friend: Friend): void {
    const person = friend.group.querySelector<SVGGElement>('.companion')
    if (!person) return
    makeGrabbable(person, locate, {
      onLift: () => company.pickUp(friend),
      onMove: ({ x, y }) => {
        friend.x = x
        friend.y = y + 34 * company.scale
      },
      onDrop: () => company.drop(friend),
      onTap: () => company.greet(friend),
    }, signal)
  }

  function makeBallTouchable(): void {
    const { ball } = company
    makeGrabbable(ballGroup, locate, {
      onLift: () => {
        ball.held = true
        ball.platform = null
      },
      onMove: ({ x, y }) => {
        ball.x = clamp(x, BALL_RADIUS, panel.clientWidth - BALL_RADIUS)
        ball.y = Math.min(y, panel.scrollHeight - BALL_RADIUS)
      },
      onDrop: (speed) => company.throwBall(speed),
      onTap: ({ x }) => company.throwBall({ x: (ball.x - x) * TAP_SPIN, y: TAP_LIFT }),
    }, signal)
  }

  company.onSpeak = (friend, line) => {
    bubble.textContent = line
    speech = { friend, secondsLeft: 1.7 + line.length * 0.04 }
  }
  company.onBounce = (side, speed) => {
    const at = toScreen({ x: side === 'left' ? 0 : panel.clientWidth, y: company.ball.y })
    body.skin?.poke(at, { x: clamp(speed / 22, -18, 18), y: 0 })
  }

  measure()
  const resizing = new ResizeObserver(measure)
  resizing.observe(panel)
  if (panel.firstElementChild) resizing.observe(panel.firstElementChild)
  document.fonts?.ready.then(() => !signal.aborted && measure()).catch(() => {})

  if (!still) {
    company.friends.forEach(makeTouchable)
    makeBallTouchable()
    panel.addEventListener('scroll', () => {
      company.scrolled(screen())
      wake()
    }, { signal, passive: true })
    panel.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('[data-letter]')) company.letterKnocked()
    }, { signal })
    window.addEventListener('pointermove', wake, { signal, passive: true })
    window.addEventListener('pointerdown', wake, { signal, passive: true })
    window.addEventListener('keydown', wake, { signal })
    document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()), { signal })
    wake()
  }

  return () => {
    listeners.abort()
    resizing.disconnect()
    sleep()
    bubble.hidden = true
  }
}
