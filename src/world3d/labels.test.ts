import { describe, expect, it } from 'vitest'
import { boxAt, placeLabel, touches, type Box } from './labels'

const land = boxAt(200, 220, 60, 60)
const label = { id: 1, w: 80, h: 20, centre: { x: 200, y: 190 }, land, small: true }
const scene = { placed: [], landmarks: [], ownerAt: () => null, width: 400, height: 400 }

const apart = (a: Box, b: Box) => a.bottom <= b.top || a.top >= b.bottom || a.left >= b.right || a.right <= b.left

describe('placeLabel', () => {
  it('names a small island beside its land, never on top of it or of another label', () => {
    const first = placeLabel(label, scene)
    const second = placeLabel(label, { ...scene, placed: [first!.box] })
    expect(touches(first!.box, second!.box)).toBe(false)
    for (const spot of [first, second]) expect(apart(spot!.box, land)).toBe(true)
  })

  it('keeps a big island\'s name off its landmark', () => {
    const castle = boxAt(200, 202, 40, 24)
    const big = { ...label, small: false, land: boxAt(200, 300, 300, 220) }
    const spot = placeLabel(big, { ...scene, landmarks: [castle], ownerAt: () => 1 })
    expect(apart(spot!.box, castle)).toBe(true)
  })

  it('hides a name that has no free spot', () => {
    expect(placeLabel(label, { ...scene, placed: [{ left: 0, right: 400, top: 0, bottom: 400 }] })).toBeNull()
  })
})
