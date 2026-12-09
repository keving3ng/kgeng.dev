/**
 * The "right now" list at the top of the homepage.
 *
 * Edit it whenever things change: add, remove or reorder items.
 * - `note`: a line you write. `to` is an optional link (a path on this site or a full url).
 * - `last-shipped`: fills itself with the projects the agents shipped most recently.
 * - `shipped-today`: fills itself with how much shipped in the last 24 hours.
 * - `latest-post`: fills itself with the newest post.
 * Live items hide themselves when there is nothing to show.
 *
 * To invent a new kind, add it to `NowItem` and give it a component in src/components/home/NowList.tsx.
 */
import { paths } from './paths'

export type NowItem =
  | { kind: 'note'; text: string; to?: string }
  | { kind: 'last-shipped'; count: number }
  | { kind: 'shipped-today' }
  | { kind: 'latest-post' }

export const nowItems: NowItem[] = [
  { kind: 'note', text: 'an office of ai agents, one for each project', to: paths.bullpen },
  { kind: 'note', text: 'this site, which is slowly turning into a bakery' },
  { kind: 'note', text: 'a city with one tile for every change the agents ship', to: paths.world },
  { kind: 'last-shipped', count: 3 },
  { kind: 'shipped-today' },
  { kind: 'latest-post' },
]
