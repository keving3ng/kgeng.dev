import { cellKey, type PlacedTile } from './layout'

type Point = readonly [number, number]
export type Cell = [number, number]

interface IslandPlan {
  spine: readonly Point[]
  skerries?: readonly Point[]
  rough?: number
  lagoon?: number
}

export interface Islands {
  cells: Map<number, Cell>
  lake: Cell[]
}

const HEX_STEPS: readonly Point[] = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
]
const SQRT3 = Math.sqrt(3)

const UNNAMED_PROJECT = ''
const LAGOON_PROJECT = 'vivisualizer'
const LAGOON_WATER_RADIUS = 4.1
const LAGOON_REACH = 5

const ISLANDS: Readonly<Record<string, IslandPlan>> = {
  [UNNAMED_PROJECT]: { spine: [[-16, -54], [2, -43], [18, -48], [33, -39]], skerries: [[-27, -63], [42, -60]], rough: 13 },
  bullpen: { spine: [[0, 36], [14, 26], [26, 36], [36, 28]], skerries: [[14, 62], [30, 66]], rough: 14 },
  workbench: { spine: [[-37, -18], [-30, -4], [-38, 14]], skerries: [[-50, 24], [-19, 24]], rough: 12 },
  'vball-tracker': { spine: [[38, -20], [46, -6], [43, 10]], skerries: [[52, 14]], rough: 6 },
  vivisualizer: { spine: [[-1, -SQRT3]], rough: 4, lagoon: 7.5 },
  overpour: { spine: [[-40, -48], [-29, -40]], skerries: [[-46, -62]], rough: 9 },
  'kgeng-dev': { spine: [[21, -3], [28, 4]], rough: 7 },
  kegclaude: { spine: [[-15, -26]], rough: 6 },
  kegrun: { spine: [[-18, 36], [-15, 42]], rough: 6 },
  'tv-but-better': { spine: [[-30, 52]], rough: 6 },
  'icloud-mover': { spine: [[-46, 38], [-42, 41]], rough: 5 },
  boardroom: { spine: [[-10, 60]], rough: 5 },
  'partiful-api': { spine: [[21, -23]], rough: 4 },
  kwant: { spine: [[47, 56]], rough: 4 },
  'keg-watch': { spine: [[49, -38]], rough: 4 },
  matchamap: { spine: [[-17, 11]], rough: 3 },
  'keg-discord': { spine: [[31, -15]], rough: 3 },
  vivoot: { spine: [[-49, -31]], rough: 3 },
  claudespace: { spine: [[-45, 62]], rough: 3 },
}

const DEFAULT_ROUGHNESS = 4
const UNLISTED_RADIUS = 74
const SKERRY_FIRST_TILE = 24
const SKERRY_EVERY = 11
const COARSE_WAVE = 9
const FINE_WAVE = 4
const FINE_SHARE = 0.45
const FNV_OFFSET = 2166136261
const FNV_PRIME = 16777619
const UINT32 = 4294967296
const TURN_STEPS = 3600

function hashString(text: string): number {
  let hash = FNV_OFFSET
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), FNV_PRIME) >>> 0
  }
  return hash
}

const corners = new Map<string, number>()

function lattice(seed: string, x: number, z: number): number {
  const key = `${x}:${seed}:${z}:${x * z}`
  const known = corners.get(key)
  if (known !== undefined) return known
  const value = hashString(key) / UINT32
  corners.set(key, value)
  return value
}

const smooth = (t: number): number => t * t * (3 - 2 * t)
const mix = (a: number, b: number, t: number): number => a + (b - a) * t

function valueNoise(seed: string, x: number, z: number): number {
  const [x0, z0] = [Math.floor(x), Math.floor(z)]
  const [tx, tz] = [smooth(x - x0), smooth(z - z0)]
  const near = mix(lattice(seed, x0, z0), lattice(seed, x0 + 1, z0), tx)
  const far = mix(lattice(seed, x0, z0 + 1), lattice(seed, x0 + 1, z0 + 1), tx)
  return mix(near, far, tz)
}

const worldPoint = ([q, r]: Cell): Point => [2 * q + r, SQRT3 * r]

function nearestCell([x, z]: Point): Cell {
  const r = Math.round(z / SQRT3)
  return [Math.round((x - r) / 2), r]
}

const neighboursOf = ([q, r]: Cell): Cell[] => HEX_STEPS.map(([dq, dr]) => [q + dq, r + dr])

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const lengthSquared = dx * dx + dz * dz
  const along = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / lengthSquared))
  return Math.hypot(p[0] - a[0] - along * dx, p[1] - a[1] - along * dz)
}

function distanceToSpine(p: Point, spine: readonly Point[]): number {
  const [first, ...rest] = spine
  let best = Math.hypot(p[0] - first[0], p[1] - first[1])
  let from = first
  for (const to of rest) {
    best = Math.min(best, distanceToSegment(p, from, to))
    from = to
  }
  return best
}

function planFor(project: string): IslandPlan {
  const listed = ISLANDS[project]
  if (listed) return listed
  const angle = ((hashString(project) % TURN_STEPS) / TURN_STEPS) * 2 * Math.PI
  return { spine: [[Math.cos(angle) * UNLISTED_RADIUS, Math.sin(angle) * UNLISTED_RADIUS]] }
}

interface Candidate {
  cell: Cell
  cost: number
}

class CheapestFirst {
  private readonly heap: Candidate[] = []

  push(candidate: Candidate): void {
    const { heap } = this
    let at = heap.push(candidate) - 1
    while (at > 0) {
      const parent = (at - 1) >> 1
      if (heap[parent].cost <= candidate.cost) break
      heap[at] = heap[parent]
      at = parent
    }
    heap[at] = candidate
  }

  pop(): Candidate | undefined {
    const { heap } = this
    const [top] = heap
    const last = heap.pop()
    if (last === undefined || heap.length === 0) return top
    let at = 0
    for (;;) {
      let child = 2 * at + 1
      if (child >= heap.length) break
      if (child + 1 < heap.length && heap[child + 1].cost < heap[child].cost) child++
      if (heap[child].cost >= last.cost) break
      heap[at] = heap[child]
      at = child
    }
    heap[at] = last
    return top
  }
}

type Owners = Map<string, string>

class Shore {
  private readonly open = new CheapestFirst()
  private readonly seen = new Set<string>()

  constructor(
    private readonly name: string,
    private readonly project: string,
    private readonly plan: IslandPlan,
    private readonly owners: Owners,
  ) {
    const [[x, z]] = plan.spine
    this.offer(nearestCell([x + (plan.lagoon ?? 0), z]))
  }

  next(): Cell {
    for (let next = this.open.pop(); next; next = this.open.pop()) {
      const { cell } = next
      neighboursOf(cell).forEach((neighbour) => this.offer(neighbour))
      if (this.owners.has(cellKey(...cell)) || this.touchesAnotherIsland(cell)) continue
      this.owners.set(cellKey(...cell), this.project)
      return cell
    }
    throw new Error(`no room left for ${this.name}`)
  }

  private offer(cell: Cell): void {
    const key = cellKey(...cell)
    if (this.seen.has(key)) return
    this.seen.add(key)
    this.open.push({ cell, cost: this.costOf(cell) })
  }

  private costOf(cell: Cell): number {
    const point = worldPoint(cell)
    const { spine, rough = DEFAULT_ROUGHNESS, lagoon = 0 } = this.plan
    const coarse = valueNoise(this.name, point[0] / COARSE_WAVE, point[1] / COARSE_WAVE)
    const fine = valueNoise(`${this.name}~`, point[0] / FINE_WAVE, point[1] / FINE_WAVE)
    return Math.abs(distanceToSpine(point, spine) - lagoon) + rough * (coarse + FINE_SHARE * fine)
  }

  private touchesAnotherIsland(cell: Cell): boolean {
    return neighboursOf(cell).some((neighbour) => (this.owners.get(cellKey(...neighbour)) ?? this.project) !== this.project)
  }
}

class Island {
  private readonly main: Shore
  private readonly skerries: Shore[]
  private count = 0

  constructor(project: string, owners: Owners) {
    const plan = planFor(project)
    this.main = new Shore(project, project, plan, owners)
    this.skerries = (plan.skerries ?? []).map((at, i) => new Shore(`${project}#${i}`, project, { spine: [at], rough: plan.rough }, owners))
  }

  next(): Cell {
    const ordinal = this.count++
    const offshore = ordinal - SKERRY_FIRST_TILE
    if (this.skerries.length === 0 || offshore < 0 || offshore % SKERRY_EVERY !== 0) return this.main.next()
    return this.skerries[(offshore / SKERRY_EVERY) % this.skerries.length].next()
  }
}

function lagoonCells(): Cell[] {
  const [centre] = planFor(LAGOON_PROJECT).spine
  const [q0, r0] = nearestCell(centre)
  const cells: Cell[] = []
  for (let q = q0 - LAGOON_REACH; q <= q0 + LAGOON_REACH; q++) {
    for (let r = r0 - LAGOON_REACH; r <= r0 + LAGOON_REACH; r++) {
      const [x, z] = worldPoint([q, r])
      if (Math.hypot(x - centre[0], z - centre[1]) <= LAGOON_WATER_RADIUS) cells.push([q, r])
    }
  }
  return cells
}

export function islandsFor(tiles: readonly (PlacedTile & { id: number })[]): Islands {
  const lake = lagoonCells()
  const owners: Owners = new Map(lake.map((cell) => [cellKey(...cell), LAGOON_PROJECT]))
  const islands = new Map<string, Island>()
  const cells = new Map<number, Cell>()
  for (const tile of [...tiles].sort((a, b) => a.id - b.id)) {
    const project = tile.project ?? UNNAMED_PROJECT
    const island = islands.get(project) ?? new Island(project, owners)
    islands.set(project, island)
    cells.set(tile.id, island.next())
  }
  return { cells, lake }
}
