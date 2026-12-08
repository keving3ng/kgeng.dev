import type { RoomId } from '../lib/bakery/building'
import { paths, projectPath } from './paths'

/** The card that opens when a room in the bakery is tapped. `link` is the page the room stands for. */
export interface RoomCard {
  title: string
  text: string
  link?: { label: string; to: string }
}

const bakery: RoomCard = {
  title: 'the bakery',
  text: 'every loaf is a piece of software, and every baker is an ai agent that looks after one project. they only bake when the real agent is working.',
  link: { label: 'every project', to: paths.work },
}

export const roomCards: Record<RoomId, RoomCard> = {
  founder: { title: 'the founder’s office', text: 'hi, i’m kevin. i’m a software engineer at faire, and i’m building an autonomous software factory at home. this is it, as a bakery.', link: { label: 'what i do for work', to: paths.about } },
  press: { title: 'the publishing house', text: 'where the writing gets done.', link: { label: 'read it', to: paths.writing } },
  gym: { title: 'the gym', text: 'the line on the wall is a real run.', link: { label: 'my running', to: '/#running' } },
  leon: { title: 'leon’s office', text: 'i message leon on telegram. leon briefs the other agents and only bothers me when something needs a human.', link: { label: 'see who’s working', to: paths.bullpen } },
  lunch: { title: 'the lunchroom', text: 'no work happens here.' },
  pong: { title: 'ping pong', text: 'it’s always best of seven.' },
  cafe: { title: 'the cafe', text: 'overpour is behind the counter.', link: { label: 'things i like', to: paths.picks } },
  orders: { title: 'orders', text: 'i have an idea and it becomes a ticket. the rail is workbench, my task board.', link: { label: 'about workbench', to: projectPath('workbench') } },
  bakeA: bakery,
  bakeB: bakery,
  oven: { title: 'jonas, the oven', text: 'the server in my home. everything in the building runs on it.', link: { label: 'about jonas', to: projectPath('keglab') } },
  dock: { title: 'deliveries', text: 'when something really ships, keg drives off with it.', link: { label: 'about keg', to: projectPath('keg-tool') } },
  court: { title: 'the court', text: 'volleyball, with a view.' },
  garden: { title: 'the roof garden', text: 'the closest the staff get to a holiday.', link: { label: 'my trips', to: paths.trips } },
}
