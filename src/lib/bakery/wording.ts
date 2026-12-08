import type { BullpenSnapshot } from '../../types/bullpen'
import { CAST, type CharacterId } from './cast'
import type { BakeryNews } from './live'
import type { Replay, ReplayBeat } from './replay'

const THIS_YEAR_FORMAT: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', timeZone: 'UTC' }
const MAX_NAMED = 2

const things = (count: number): string => `${count} ${count === 1 ? 'thing' : 'things'}`

function listNames(ids: CharacterId[]): string {
  const names = ids.map((id) => CAST[id].name)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join()
}

/** `dec 7`, or `jul 19, 2025` when it is not the year of `today`. */
export function formatDay(day: string, today: string): string {
  const isThisYear = day.slice(0, 4) === today.slice(0, 4)
  return new Date(day).toLocaleDateString('en-US', isThisYear ? THIS_YEAR_FORMAT : { ...THIS_YEAR_FORMAT, year: 'numeric' }).toLowerCase()
}

function formatDays(firstDay: string, lastDay: string, today: string): string {
  return firstDay === lastDay ? formatDay(lastDay, today) : `${formatDay(firstDay, today)} to ${formatDay(lastDay, today)}`
}

/** One line about what is really going on. */
export function describeNews(news: BakeryNews, snapshot: BullpenSnapshot | null): string {
  if (!news.open || !snapshot) return 'closed for the night. the real office hasn’t checked in.'
  const working = [...news.working]
  if (working.length > 0) return `${listNames(working)} ${working.length === 1 ? 'is' : 'are'} baking right now.`
  return `nobody’s baking right now. ${things(snapshot.totals.shipped_24h)} shipped since yesterday.`
}

export function describeBeat({ firstDay, lastDay, bakers, total }: ReplayBeat, today: string): string {
  const named = bakers.slice(0, MAX_NAMED).map(({ id, count }) => `${CAST[id].name} ${count}`)
  const others = bakers.slice(MAX_NAMED).reduce((sum, { count }) => sum + count, 0)
  const parts = others > 0 ? [...named, `others ${others}`] : named
  return `${formatDays(firstDay, lastDay, today)}: ${parts.join(', ')}. ${total} so far.`
}

export const describeStart = ({ firstDay, lastDay }: Replay, today: string): string => `what really shipped, ${formatDays(firstDay, lastDay, today)}.`

export function describeEnd({ firstDay, lastDay, total }: Replay, today: string): string {
  return total === 0 ? `nothing shipped, ${formatDays(firstDay, lastDay, today)}.` : `${things(total)} really shipped, ${formatDays(firstDay, lastDay, today)}.`
}
