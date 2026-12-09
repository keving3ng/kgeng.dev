import type { BullpenSnapshot } from '../../types/bullpen'
import { CAST, type CharacterId } from './cast'
import type { BakeryNews } from './live'

const things = (count: number): string => `${count} ${count === 1 ? 'thing' : 'things'}`

function listNames(ids: CharacterId[]): string {
  const names = ids.map((id) => CAST[id].name)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join()
}

/** One line about what is really going on. */
export function describeNews(news: BakeryNews, snapshot: BullpenSnapshot | null): string {
  if (!news.open || !snapshot) return 'closed for the night. the real office hasn’t checked in.'
  const working = [...news.working]
  if (working.length > 0) return `${listNames(working)} ${working.length === 1 ? 'is' : 'are'} baking right now.`
  return `nobody’s baking right now. ${things(snapshot.totals.shipped_24h)} shipped since yesterday.`
}
