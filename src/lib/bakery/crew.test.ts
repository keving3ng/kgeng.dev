import { describe, expect, it, vi } from 'vitest'
import { planBuilding } from './building'
import { Crew } from './crew'
import { windowScene } from './scenes'
import { STATIONS } from './stations'

describe('Crew spots', () => {
  it.each(['running', 'writing'] as const)('SITE-62: never puts two people on one spot (e.g. the treadmill) after the %s window', (scene) => {
    let seed = 7
    vi.spyOn(Math, 'random').mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647)
    const building = planBuilding(4)
    const crew = new Crew(building)
    const onSpot = ({ activity, room, x }: (typeof STATIONS)[number]): number => crew.people.filter((p) =>
      p.state === 'busy' && p.activity === activity && p.room === room && Math.abs(p.x - building.rooms[room].x - x) < 1).length
    let most = 0
    for (let round = 0; round < 40; round++) {
      crew.playScene(windowScene(scene, new Set()))
      crew.tick(1)
      crew.leaveScene()
      for (let i = 0; i < 400; i++) {
        crew.tick(1 / 10)
        most = Math.max(most, ...STATIONS.map(onSpot))
      }
    }
    vi.restoreAllMocks()
    expect(most).toBe(1)
  })
})
