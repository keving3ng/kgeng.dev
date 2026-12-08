import { describe, expect, it } from 'vitest'
import { panelOutline } from './outline'
import { Skin } from './skin'

const BREATHING_ROOM = 8

describe('Skin', () => {
  it('stretches a long way when pulled, then settles back into breathing', () => {
    const skin = new Skin()
    skin.reshape(panelOutline({ left: 0, top: 0, right: 375, bottom: 800, radius: 28, headX: 290 }), 2)
    const grabbed = skin.nearestHome({ x: 120, y: 0 })
    const stretch = (): number => {
      const { x, y } = skin.offsetNear(grabbed)
      return Math.hypot(x, y)
    }
    let frame = 0
    const run = (frames: number): void => {
      for (const end = frame + frames; frame < end; frame++) skin.step(frame / 60)
    }

    skin.pull = { from: grabbed, by: { x: 0, y: 170 } }
    run(60)
    expect(stretch()).toBeGreaterThan(40)

    skin.pull = null
    run(240)
    expect(stretch()).toBeLessThan(BREATHING_ROOM)
  })
})
