import { describe, expect, it } from 'vitest'
import { windowLabel } from './rooms'
import { windowScene } from './scenes'

describe('homepage window label names the room it shows (SITE-59)', () => {
  it.each([['hello', 'in founder’s office'], ['factory', 'in bakery'], ['trips', null]] as const)('%s', (scene, place) => {
    expect(windowLabel(windowScene(scene, new Set()).room)).toBe(place ? `my ai agents at work, ${place}` : 'my ai agents at work')
  })
})
