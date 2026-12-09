/**
 * The running data on the homepage: this year's totals and the last few runs for the hill.
 * Distance, pace, start time and shape only. No names, notes, places, maps or heart rate:
 * a run's title is made from when it started, so nothing personal is ever published.
 */

/** A run on the homepage hill. `shape` is its profile from 0 to 1: height outdoors, speed on a treadmill. */
export interface Run {
  title: string
  detail: string
  shape: number[]
}

export interface RunSummary {
  year: number
  yearRuns: number
  yearKm: number
  /** Newest first. */
  runs: Run[]
}

/** One run as stored: `shape` is null when it was sent without samples. */
export interface StoredRun {
  /** The watch's id for the run, so sending it again updates it. */
  id: string
  /** Local start, e.g. 2026-12-08T21:21:15. */
  startedAt: string
  meters: number
  movingSeconds: number
  shape: number[] | null
}

export const SHAPE_POINTS = 72
export const RUNS_ON_THE_HILL = 8
/** Less climb than this and the height is just noise, so the hill shows speed instead. */
const MIN_CLIMB_METERS = 10
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const PARTS_OF_DAY: [fromHour: number, name: string][] = [[0, 'night'], [5, 'morning'], [12, 'afternoon'], [17, 'evening'], [21, 'night']]

/** Resamples to `points` values and stretches them to fill 0 to 1. */
export function shapeFrom(samples: number[], points = SHAPE_POINTS): number[] {
  if (samples.length === 0) return Array.from({ length: points }, () => 0)
  const picked = Array.from({ length: points }, (_, i) => samples[Math.round((i * (samples.length - 1)) / (points - 1))])
  const [low, high] = [Math.min(...picked), Math.max(...picked)]
  const range = high - low || 1
  return picked.map((value) => Math.round(((value - low) / range) * 100) / 100)
}

/** Height when the run climbed, speed when it was flat. Null with no samples at all. */
export function profileShape(altitude: number[], speed: number[]): number[] | null {
  const climb = altitude.length > 0 ? Math.max(...altitude) - Math.min(...altitude) : 0
  if (climb >= MIN_CLIMB_METERS) return shapeFrom(altitude)
  if (speed.length > 0) return shapeFrom(speed)
  return null
}

function formatPace(meters: number, seconds: number): string {
  const perKm = Math.round(seconds / (meters / 1000))
  return `${Math.floor(perKm / 60)}:${String(perKm % 60).padStart(2, '0')}/km`
}

function partOfDay(hour: number): string {
  const [, name] = [...PARTS_OF_DAY].reverse().find(([fromHour]) => hour >= fromHour) ?? PARTS_OF_DAY[0]
  return name
}

export function toRun({ startedAt, meters, movingSeconds, shape }: StoredRun & { shape: number[] }): Run {
  const [month, day, hour] = [Number(startedAt.slice(5, 7)), Number(startedAt.slice(8, 10)), Number(startedAt.slice(11, 13))]
  return {
    title: `${partOfDay(hour)} run, ${MONTHS[month - 1]} ${day}`,
    detail: `${(meters / 1000).toFixed(1)} km at ${formatPace(meters, movingSeconds)}`,
    shape,
  }
}

const hasShape = (run: StoredRun): run is StoredRun & { shape: number[] } => run.shape !== null

/** This year's totals and the newest runs that have a shape. */
export function summarise(stored: readonly StoredRun[], year: number): RunSummary {
  const newestFirst = [...stored].sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  const thisYear = newestFirst.filter(({ startedAt }) => startedAt.startsWith(`${year}-`))
  const meters = thisYear.reduce((total, run) => total + run.meters, 0)
  return {
    year,
    yearRuns: thisYear.length,
    yearKm: Math.round(meters / 100) / 10,
    runs: newestFirst.filter(hasShape).slice(0, RUNS_ON_THE_HILL).map(toRun),
  }
}
