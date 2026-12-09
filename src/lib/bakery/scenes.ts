import type { SceneId } from '../../config/scenes'
import type { RoomId } from './building'
import type { CharacterId } from './cast'
import type { Good } from './goods'
import type { Activity } from './stations'

/** The small window shows one room and two or three people, picked by the section being read. */

export interface Spot {
  id: CharacterId
  /** From the left of the room. */
  x: number
  activity: Activity
  facing: 1 | -1
  item: Good | null
}

export interface WindowScene {
  room: RoomId
  spots: Spot[]
}

const spot = (id: CharacterId, x: number, activity: Activity, facing: 1 | -1 = 1, item: Good | null = null): Spot => ({ id, x, activity, facing, item })

const SCENES: Record<SceneId, WindowScene> = {
  hello: { room: 'founder', spots: [spot('bullpen', 150, 'type'), spot('vivi', 244, 'selfie', -1, 'phone')] },
  bullpen: { room: 'leon', spots: [spot('leon', 84, 'throw'), spot('bullpen', 32, 'eat', 1, 'mug')] },
  factory: { room: 'bakeA', spots: [spot('vivoot', 122, 'talk'), spot('workbench', 180, 'eat', -1, 'mug')] },
  jonas: { room: 'oven', spots: [spot('keg', 56, 'talk'), spot('temp', 276, 'talk', -1, 'bunlet')] },
  writing: { room: 'press', spots: [spot('workbench', 78, 'type'), spot('matchamap', 252, 'nap', -1)] },
  trips: { room: 'garden', spots: [spot('vivi', 96, 'talk'), spot('matchamap', 190, 'nap', -1)] },
  running: { room: 'gym', spots: [spot('kegrun', 88, 'run'), spot('vball', 222, 'lift')] },
  cafe: { room: 'cafe', spots: [spot('overpour', 78, 'talk'), spot('vivi', 196, 'eat', 1, 'mug')] },
}

const BENCHES = [{ x: 88, facing: 1 }, { x: 212, facing: -1 }] as const

/** Nobody kneads in the window unless an agent is really working. */
export function windowScene(scene: SceneId, working: ReadonlySet<CharacterId>): WindowScene {
  if (scene !== 'factory' || working.size === 0) return SCENES[scene]
  const bakers = [...working].slice(0, BENCHES.length)
  return { room: 'bakeA', spots: bakers.map((id, i) => spot(id, BENCHES[i].x, 'knead', BENCHES[i].facing)) }
}
