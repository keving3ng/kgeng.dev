import { paths } from './paths'

export type SceneId = 'hello' | 'bullpen' | 'factory' | 'jonas' | 'writing' | 'trips' | 'running' | 'cafe'

const scenesByPrefix: [prefix: string, scene: SceneId][] = [
  [paths.bullpen, 'bullpen'],
  [paths.work, 'factory'],
  [paths.writing, 'writing'],
  ['/post', 'writing'],
  [paths.trips, 'trips'],
  [paths.picks, 'cafe'],
]

export function sceneForPath(pathname: string): SceneId {
  const match = scenesByPrefix.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  return match ? match[1] : 'hello'
}
