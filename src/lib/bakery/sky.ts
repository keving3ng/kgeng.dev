type Colour = [red: number, green: number, blue: number]

const NIGHT: Colour = [27, 22, 74]
const DAY: Colour = [150, 212, 245]
/** Sky colour by hour of the day. Hours in between are blended. */
const SKY: [hour: number, colour: Colour][] = [
  [0, NIGHT],
  [5, [48, 40, 110]],
  [6.5, [255, 178, 150]],
  [8.5, DAY],
  [16, DAY],
  [17.5, [255, 176, 110]],
  [19, [120, 62, 134]],
  [21, NIGHT],
  [24, NIGHT],
]
const GRASS: Colour = [60, 130, 100]
const DARK_BELOW = 110

export interface Sky {
  sky: string
  hills: string
  /** Stars come out. */
  dark: boolean
}

export function skyAt(hour: number): Sky {
  const next = Math.max(1, SKY.findIndex(([at]) => at > hour))
  const [[fromHour, from], [toHour, to]] = [SKY[next - 1], SKY[next]]
  const blend = (hour - fromHour) / (toHour - fromHour)
  const colour = from.map((value, i) => Math.round(value + (to[i] - value) * blend))
  const hills = colour.map((value, i) => Math.round(value * 0.55 + GRASS[i] * 0.35))
  const [red, green, blue] = colour
  return { sky: `rgb(${colour.join(' ')})`, hills: `rgb(${hills.join(' ')})`, dark: red * 0.3 + green * 0.6 + blue * 0.1 < DARK_BELOW }
}

export function hourNow(): number {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}
