const MS_PER_DAY = 86_400_000

export interface Streaks {
  current: number
  best: number
}

export function daySerial(day: string): number {
  return Math.round(Date.parse(`${day}T00:00:00Z`) / MS_PER_DAY)
}

export function dayFromSerial(serial: number): string {
  return new Date(serial * MS_PER_DAY).toISOString().slice(0, 10)
}

export function streaksOf(days: readonly string[], today: string): Streaks {
  const active = [...new Set(days.map(daySerial))].sort((a, b) => a - b)
  let best = 0
  let run = 0
  let previous = Number.NaN
  for (const serial of active) {
    run = serial === previous + 1 ? run + 1 : 1
    best = Math.max(best, run)
    previous = serial
  }
  const todaySerial = daySerial(today)
  const activeSet = new Set(active)
  let cursor = activeSet.has(todaySerial) ? todaySerial : todaySerial - 1
  let current = 0
  while (activeSet.has(cursor)) {
    current++
    cursor--
  }
  return { current, best }
}
