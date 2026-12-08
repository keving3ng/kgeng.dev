import { createLoop, stepSquash, type Squash } from './spring'

export const HILL_HEIGHT = 100
const MORPH_SPEED = 5
const DENT_SPEED = 9
const DENT_DEPTH = 14
const DENT_REACH = 2.5

/** Svg path of a filled hill, one unit wide per sample. `dents` push samples down. */
export function hillPath(shape: number[], dents: Squash[] = []): string {
  const ridge = shape.map((height, x) => `L${x} ${((1 - height) * HILL_HEIGHT + (dents[x]?.press ?? 0) * DENT_DEPTH).toFixed(1)}`)
  return `M0 ${HILL_HEIGHT * 2}${ridge.join('')}L${shape.length - 1} ${HILL_HEIGHT * 2}Z`
}

export interface Hill {
  /** Melts into another run's shape. */
  morphTo: (shape: number[]) => void
  /** Squashes the ground at `position`, from 0 (left) to 1 (right). */
  dent: (position: number) => void
  /** Height of the ground at `position`, from 0 to 1, dents included. */
  heightAt: (position: number) => number
  stop: () => void
}

/** A soft hill drawn into `path`. Every shape must have as many samples as the first. */
export function createHill(path: SVGPathElement, firstShape: number[]): Hill {
  const shape = [...firstShape]
  let wanted = firstShape
  const dents = shape.map((): Squash => ({ press: 0, speed: 0 }))

  const loop = createLoop((seconds) => {
    let moving = false
    shape.forEach((height, i) => {
      const gap = wanted[i] - height
      const morphing = Math.abs(gap) > 0.002
      shape[i] = morphing ? height + gap * Math.min(1, seconds * MORPH_SPEED) : wanted[i]
      const denting = stepSquash(dents[i], seconds)
      moving = moving || morphing || denting
    })
    path.setAttribute('d', hillPath(shape, dents))
    return moving
  })

  return {
    morphTo: (next) => {
      wanted = next
      loop.start()
    },
    dent: (position) => {
      const centre = position * (dents.length - 1)
      dents.forEach((dent, i) => {
        dent.speed += DENT_SPEED * Math.exp(-(((i - centre) / DENT_REACH) ** 2))
      })
      loop.start()
    },
    heightAt: (position) => {
      const at = Math.max(0, Math.min(shape.length - 1.001, position * (shape.length - 1)))
      const left = Math.floor(at)
      const height = (i: number): number => shape[i] - (dents[i].press * DENT_DEPTH) / HILL_HEIGHT
      return height(left) + (height(left + 1) - height(left)) * (at - left)
    },
    stop: loop.stop,
  }
}
