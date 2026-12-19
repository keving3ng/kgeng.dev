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
