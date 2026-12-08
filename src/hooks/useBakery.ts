import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { SceneId } from '../config/scenes'
import { usePage } from '../contexts/PageContext'
import type { Bakery, BakeryEvents, BakeryView } from '../lib/bakery/bakery'

export interface BakeryRefs {
  stage: RefObject<HTMLDivElement>
  back: RefObject<SVGSVGElement>
  front: RefObject<SVGSVGElement>
  bubble: RefObject<HTMLDivElement>
}

/** Opens the bakery once its code has loaded, and keeps it in step with the page. Null until then. */
export function useBakery(refs: BakeryRefs, wallRef: RefObject<HTMLElement>, view: BakeryView, scene: SceneId, events: BakeryEvents): Bakery | null {
  const { still } = usePage()
  const [bakery, setBakery] = useState<Bakery | null>(null)
  const latest = useRef({ view, scene, still, events })
  const { stage: stageRef, back: backRef, front: frontRef, bubble: bubbleRef } = refs

  useLayoutEffect(() => {
    latest.current = { view, scene, still, events }
  })

  useEffect(() => {
    let cancelled = false
    let stop = (): void => {}

    const open = async (): Promise<void> => {
      const { startBakery } = await import('../lib/bakery/bakery')
      const [wall, stage, back, front, bubble] = [wallRef.current, stageRef.current, backRef.current, frontRef.current, bubbleRef.current]
      if (cancelled || !wall || !stage || !back || !front || !bubble) return
      const started = startBakery({ wall, stage, back, front, bubble }, {
        onPick: (target) => latest.current.events.onPick(target),
        onReplayBeat: (beat) => latest.current.events.onReplayBeat(beat),
        onReplayEnd: () => latest.current.events.onReplayEnd(),
      }, latest.current)
      stop = started.stop
      setBakery(started)
    }

    open().catch((err: unknown) => console.error('the bakery could not open', err))
    return () => {
      cancelled = true
      stop()
    }
  }, [wallRef, stageRef, backRef, frontRef, bubbleRef])

  useLayoutEffect(() => bakery?.setView(view), [bakery, view])
  useLayoutEffect(() => bakery?.setScene(scene), [bakery, scene])
  useLayoutEffect(() => bakery?.setStill(still), [bakery, still])

  return bakery
}
