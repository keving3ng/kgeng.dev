/** Shape of the page panel at rest, before it breathes or gets pulled. */

export interface Point {
  x: number
  y: number
}

export interface PanelBox {
  left: number
  top: number
  right: number
  bottom: number
  radius: number
  /** Where the head pokes up from the top edge, if there is one. */
  headX: number | null
}

/** Points along the top edge. They come first in the outline. */
export const TOP_POINTS = 60
const SIDE_POINTS = 30
const BOTTOM_POINTS = 22
const CORNER_POINTS = 7
const HEAD_HEIGHT = 29
const HEAD_HALF_WIDTH = 31

function edge(from: Point, to: Point, count: number): Point[] {
  return Array.from({ length: count }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / count,
    y: from.y + ((to.y - from.y) * i) / count,
  }))
}

function corner(centre: Point, radius: number, startDegrees: number): Point[] {
  return Array.from({ length: CORNER_POINTS }, (_, i) => {
    const angle = ((startDegrees + (i / CORNER_POINTS) * 90) * Math.PI) / 180
    return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius }
  })
}

function headBump(x: number, headX: number): number {
  return HEAD_HEIGHT * Math.exp(-(((x - headX) / HEAD_HALF_WIDTH) ** 4))
}

/** Clockwise from the top left. */
export function panelOutline({ left, top, right, bottom, radius, headX }: PanelBox): Point[] {
  const [x0, x1, y0, y1] = [left + radius, right - radius, top + radius, bottom - radius]
  const topEdge = edge({ x: x0, y: top }, { x: x1, y: top }, TOP_POINTS)
  return [
    ...(headX === null ? topEdge : topEdge.map(({ x, y }) => ({ x, y: y - headBump(x, headX) }))),
    ...corner({ x: x1, y: y0 }, radius, -90),
    ...edge({ x: right, y: y0 }, { x: right, y: y1 }, SIDE_POINTS),
    ...corner({ x: x1, y: y1 }, radius, 0),
    ...edge({ x: x1, y: bottom }, { x: x0, y: bottom }, BOTTOM_POINTS),
    ...corner({ x: x0, y: y1 }, radius, 90),
    ...edge({ x: left, y: y1 }, { x: left, y: y0 }, SIDE_POINTS),
    ...corner({ x: x0, y: y0 }, radius, 180),
  ]
}

/** A closed, smooth svg path through the points. */
export function smoothPath(points: Point[]): string {
  const middle = (a: Point, b: Point): string => `${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}`
  const start = `M${middle(points[points.length - 1], points[0])}`
  const curves = points.map((p, i) => `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${middle(p, points[(i + 1) % points.length])}`)
  return `${start}${curves.join('')}Z`
}
