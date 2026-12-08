/**
 * Where new tiles go on the world map.
 *
 * The map is saved: a placed tile never moves, and new changes only add tiles. This module is the
 * only thing that decides where an added tile lands. It is deterministic: the same saved tiles and
 * the same feed always add the same tiles in the same cells.
 *
 * Cells are axial hex coordinates (q, r), pointy-top. Each project has an anchor on the map (the
 * place its land grows around). A new tile takes the free cell that touches existing land and is
 * cheapest for its project: near its anchor, inside its own territory, and snug against land.
 */
import type { FeedChange } from './feed'

export interface PlacedTile {
  /** An approved project key, or null for the unnamed bucket. */
  project: string | null
  /** YYYY-MM-DD */
  day: string
  q: number
  r: number
}

type Point = readonly [number, number]

const HEX_STEPS: readonly Point[] = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
]
const SQRT3 = Math.sqrt(3)

/** Water in the middle of the map. Nothing is ever placed here, so land that grows around it makes a lake. */
export const LAKE_CELLS: readonly Point[] = [
  [0, 0],
  [-1, 0],
  [0, -1],
  [1, -1],
]

/** No tile is placed further than this many steps from the centre (the water and shadow textures cover about this much). */
export const MAX_RADIUS = 16

/** Anchor of a project the table below does not list: on a ring outside the usual land. */
const UNLISTED_ANCHOR_RADIUS = 22

/**
 * Where each project's land grows (world units: +x east, +z toward the viewer). A project is a short
 * line (its spine) so long regions can stretch. The unnamed bucket lives at the back of the map.
 * Projects that are approved but have no changes yet already have a spot reserved.
 */
const UNNAMED_KEY = ''
const ANCHORS: Readonly<Record<string, readonly Point[]>> = {
  [UNNAMED_KEY]: [
    [-3, -13],
    [9, -12],
  ],
  workbench: [
    [-13, -8],
    [-14, 2],
    [-10, 10],
  ],
  overpour: [[-9, -15]],
  matchamap: [[-1, -7]],
  vivisualizer: [[0, -1]],
  'kgeng-dev': [
    [11, 2],
    [10, 8],
  ],
  bullpen: [
    [-3, 15],
    [8, 14],
  ],
  'icloud-mover': [[-15, 13]],
  'vball-tracker': [[16, -3]],
  kwant: [[14, 13]],
  kegrun: [[-5, 6]],
  'keg-discord': [[6, -3]],
  vivoot: [[-17, 6]],
  kegclaude: [[-1, -18]],
  'partiful-api': [[15, -5]],
  claudespace: [[3, 19]],
  'keg-watch': [[18, 5]],
  'tv-but-better': [[-18, -3]],
}

/** How strongly a cell inside another project's territory is avoided. */
const TERRITORY_WEIGHT = 0.5
/** Reward per neighbouring tile of the same project: land grows as a blob, not a line. */
const OWN_NEIGHBOUR_REWARD = 0.9
/** Reward per neighbouring tile of any project: fills coves before it spits out new peninsulas. */
const ANY_NEIGHBOUR_REWARD = 0.25
const FNV_OFFSET = 2166136261
const FNV_PRIME = 16777619

export const cellKey = (q: number, r: number): string => `${q},${r}`

function worldPoint(q: number, r: number): Point {
  return [2 * q + r, SQRT3 * r]
}

function hexRadius(q: number, r: number): number {
  return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2
}

function hashString(text: string): number {
  let hash = FNV_OFFSET
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, FNV_PRIME) >>> 0
  }
  return hash
}

function anchorOf(project: string | null): readonly Point[] {
  const listed = ANCHORS[project ?? UNNAMED_KEY]
  if (listed) return listed
  const angle = ((hashString(project ?? UNNAMED_KEY) % 3600) / 3600) * 2 * Math.PI
  return [[Math.cos(angle) * UNLISTED_ANCHOR_RADIUS, Math.sin(angle) * UNLISTED_ANCHOR_RADIUS]]
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const lengthSquared = dx * dx + dz * dz
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / lengthSquared))
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)
}

function distanceToAnchor(p: Point, spine: readonly Point[]): number {
  const [first] = spine
  if (spine.length === 1) return Math.hypot(p[0] - first[0], p[1] - first[1])
  let best = Infinity
  for (let i = 0; i < spine.length - 1; i++) best = Math.min(best, distanceToSegment(p, spine[i], spine[i + 1]))
  return best
}

/** Anchors of every project the map knows about, so territories are fixed before a project has a tile. */
function allSpines(): (readonly Point[])[] {
  return Object.keys(ANCHORS).map((key) => ANCHORS[key])
}

function compareCells(a: Point, b: Point): number {
  return a[0] - b[0] || a[1] - b[1]
}

interface Occupancy {
  taken: Map<string, string | null>
}

function neighbourCounts(occupancy: Occupancy, q: number, r: number, project: string | null): { own: number; any: number } {
  let own = 0
  let any = 0
  for (const [dq, dr] of HEX_STEPS) {
    const owner = occupancy.taken.get(cellKey(q + dq, r + dr))
    if (owner === undefined) continue
    any++
    if (owner === project) own++
  }
  return { own, any }
}

function costOf(occupancy: Occupancy, cell: Point, project: string | null, spines: (readonly Point[])[]): number {
  const here = worldPoint(cell[0], cell[1])
  const own = distanceToAnchor(here, anchorOf(project))
  let nearestOther = Infinity
  for (const spine of spines) {
    if (spine === anchorOf(project)) continue
    nearestOther = Math.min(nearestOther, distanceToAnchor(here, spine))
  }
  const territory = TERRITORY_WEIGHT * Math.max(0, own - nearestOther)
  const { own: ownNeighbours, any: anyNeighbours } = neighbourCounts(occupancy, cell[0], cell[1], project)
  return own + territory - OWN_NEIGHBOUR_REWARD * ownNeighbours - ANY_NEIGHBOUR_REWARD * anyNeighbours
}

function frontierCells(occupancy: Occupancy, reserved: ReadonlySet<string>): Point[] {
  const seen = new Set<string>()
  const cells: Point[] = []
  for (const key of occupancy.taken.keys()) {
    const [q, r] = key.split(',').map(Number)
    for (const [dq, dr] of HEX_STEPS) {
      const next = cellKey(q + dq, r + dr)
      if (seen.has(next) || occupancy.taken.has(next) || reserved.has(next)) continue
      seen.add(next)
      if (hexRadius(q + dq, r + dr) <= MAX_RADIUS) cells.push([q + dq, r + dr])
    }
  }
  return cells.sort(compareCells)
}

/** The free cell nearest a point, for the very first tile of an empty map. */
function cellNearest(point: Point, reserved: ReadonlySet<string>): Point {
  let best: Point = [0, 0]
  let bestDistance = Infinity
  for (let q = -MAX_RADIUS; q <= MAX_RADIUS; q++) {
    for (let r = -MAX_RADIUS; r <= MAX_RADIUS; r++) {
      if (hexRadius(q, r) > MAX_RADIUS || reserved.has(cellKey(q, r))) continue
      const [x, z] = worldPoint(q, r)
      const distance = Math.hypot(x - point[0], z - point[1])
      if (distance < bestDistance) {
        best = [q, r]
        bestDistance = distance
      }
    }
  }
  return best
}

function chooseCell(occupancy: Occupancy, project: string | null, reserved: ReadonlySet<string>, spines: (readonly Point[])[]): Point {
  if (occupancy.taken.size === 0) return cellNearest(anchorOf(project)[0], reserved)
  const candidates = frontierCells(occupancy, reserved)
  const [first] = candidates
  if (first === undefined) throw new Error('the map has no free cell left')
  let best = first
  let bestCost = Infinity
  for (const cell of candidates) {
    const cost = costOf(occupancy, cell, project, spines)
    if (cost < bestCost) {
      best = cell
      bestCost = cost
    }
  }
  return best
}

function changeKey(project: string | null, day: string): string {
  return `${project ?? ''}|${day}`
}

/**
 * The changes in the feed that have no tile yet: per project and day, the feed's count minus the
 * tiles already placed. Extra placed tiles are never removed, so a feed that shrinks changes nothing.
 * Ordered by day, then project, so the result does not depend on the feed's order.
 */
export function unplacedChanges(placed: readonly PlacedTile[], changes: readonly FeedChange[]): FeedChange[] {
  const have = new Map<string, number>()
  for (const tile of placed) have.set(changeKey(tile.project, tile.day), (have.get(changeKey(tile.project, tile.day)) ?? 0) + 1)
  const want = new Map<string, FeedChange & { count: number }>()
  for (const change of changes) {
    const key = changeKey(change.project, change.day)
    const entry = want.get(key) ?? { project: change.project, day: change.day, count: 0 }
    entry.count++
    want.set(key, entry)
  }
  const missing: FeedChange[] = []
  for (const [key, entry] of want) {
    for (let i = have.get(key) ?? 0; i < entry.count; i++) missing.push({ project: entry.project, day: entry.day })
  }
  return missing.sort((a, b) => a.day.localeCompare(b.day) || (a.project ?? '').localeCompare(b.project ?? ''))
}

/** Tiles to add so every change in the feed has one. Existing tiles are read, never changed. */
export function placeNewTiles(placed: readonly PlacedTile[], changes: readonly FeedChange[]): PlacedTile[] {
  const reserved = new Set(LAKE_CELLS.map(([q, r]) => cellKey(q, r)))
  const occupancy: Occupancy = { taken: new Map(placed.map((tile) => [cellKey(tile.q, tile.r), tile.project])) }
  const spines = allSpines()
  const added: PlacedTile[] = []
  for (const change of unplacedChanges(placed, changes)) {
    const [q, r] = chooseCell(occupancy, change.project, reserved, spines)
    occupancy.taken.set(cellKey(q, r), change.project)
    added.push({ project: change.project, day: change.day, q, r })
  }
  return added
}
