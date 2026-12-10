import type { Point } from '../living/outline'
import { FLOOR, INDOOR_ROOMS, ROOM_WIDTH, roomAt, type Building, type RoomId } from './building'
import { CHARACTER_IDS, type CharacterId, type Pastime } from './cast'
import type { Good } from './goods'
import { Lift } from './lift'
import { createPerson, keepBusy, stepPerson, type Person } from './person'
import { between, clamp, pick } from './random'
import type { WindowScene } from './scenes'
import { STATIONS, type Activity, type Station } from './stations'
import { Truck } from './truck'

/**
 * Everybody in the bakery and what they get up to. Pure numbers: drawing happens elsewhere.
 * Working bakers bake and deliveries send the truck out; both come from real data.
 * Everything else is made up.
 */

export interface FlyingGood {
  good: Good
  from: Point
  to: Point
  /** From 0 to 1. */
  progress: number
  land: () => void
}

export interface PaperBall {
  from: Point
  to: Point
  progress: number
  scores: boolean
}

export const RACK_SPACES = 22
const FOREVER = Number.POSITIVE_INFINITY
const NAP_ROOMS: RoomId[] = ['press', 'lunch', 'gym', 'garden', 'founder', 'leon', 'cafe', 'orders']
const NIGHT_SLEEPER: CharacterId = 'matchamap'
const NIGHT_SLEEPER_SPOT = { room: 'press', x: 252 } as const
const VISIT_CHANCE = 0.5
const VISIT_LINES = ['how’s it going in here?', 'status?', 'is it done or done done?']
const PARTNER_CHANCE = 0.4
const PAIR_STATIONS = ['pong', 'court'] as const
const HOP = 12
const EDGE = 14
const THROW_SECONDS = 2.1
const PAPER_KEPT = 7
const BASKET = { x: 244, y: 124 }
const TRUCK_DOOR = { x: 150, y: 86 }
const DRIVER_SEAT = 248
const GRAB_OFFSET = 26

function newLift({ shaft, floorLevels }: Building): Lift {
  return new Lift(floorLevels[floorLevels.length - 2], shaft)
}

export class Crew {
  readonly people: Person[] = CHARACTER_IDS.map(createPerson)
  readonly truck = new Truck()
  /** The one car everybody shares. */
  lift: Lift
  readonly rack: Good[] = []
  flying: FlyingGood[] = []
  paper: PaperBall[] = []
  /** Set while the small window is showing: only these people move. */
  onStage: Person[] | null = null
  open = true
  onSpeak: (person: Person, line: string) => void = () => {}
  private scene: WindowScene | null = null
  private working: ReadonlySet<CharacterId> = new Set()
  private deliveries: CharacterId[] = []
  private delivery: { baker: CharacterId; loaded: boolean } | null = null
  private throwIn = 0

  constructor(private building: Building) {
    this.lift = newLift(building)
    this.scatter()
  }

  person(id: CharacterId): Person {
    const person = this.people.find((p) => p.id === id)
    if (!person) throw new Error(`nobody called ${id} works here`)
    return person
  }

  get ovenIsOn(): boolean {
    return this.open && this.working.size > 0
  }

  /** Moves everybody over to a building with a different number of columns. */
  moveTo(building: Building): void {
    this.building = building
    this.lift = newLift(building)
    if (this.open) this.scatter()
    else this.goHome()
    if (this.scene) this.playScene(this.scene)
  }

  setWorking(working: ReadonlySet<CharacterId>): void {
    const started = [...working].filter((id) => !this.working.has(id))
    this.working = working
    if (!this.open || this.onStage) return
    started.map((id) => this.person(id)).filter((person) => this.isAvailable(person)).forEach((person) => this.decide(person))
  }

  /** Each one sends somebody to the dock with their baking, and then the truck. */
  addDeliveries(bakers: CharacterId[]): void {
    this.deliveries.push(...bakers)
  }

  /** Closed means lights out: everybody has gone home, except for one who sleeps anywhere. */
  setOpen(open: boolean): void {
    if (this.open === open) return
    this.open = open
    if (this.scene) return this.playScene(this.scene)
    if (open) return this.scatter()
    this.goHome()
  }

  playScene(scene: WindowScene): void {
    this.scene = scene
    this.paper = []
    this.people.filter(({ room }) => room === scene.room).forEach((person) => this.release(person))
    if (!this.open) {
      this.goHome()
      this.onStage = this.people.filter(({ id, room }) => id === NIGHT_SLEEPER && room === scene.room)
      return
    }
    this.onStage = scene.spots.map(({ id, x, activity, facing, item }) => {
      const person = this.person(id)
      this.release(person)
      this.place(person, scene.room, x)
      this.claimSpot(person, scene.room, x, activity)
      keepBusy(person, activity, FOREVER)
      person.facing = facing
      person.item = item
      return person
    })
  }

  /** Zoomed out: the people in the window carry on for a moment, then do as they like. */
  leaveScene(): void {
    this.onStage?.forEach((person, i) => {
      person.secondsLeft = 3 + i * 4
    })
    this.onStage = null
    this.scene = null
    if (!this.open) this.goHome()
    else this.people.filter((person) => person.state === 'away' && !this.isDriving(person)).forEach((person) => this.placeAnywhere(person))
  }

  greet(person: Person): void {
    person.hop = HOP
    this.speak(person)
  }

  pickUp(person: Person): void {
    this.release(person)
    person.state = 'held'
  }

  carry(person: Person, { x, y }: Point): void {
    person.x = x
    person.y = y + GRAB_OFFSET
  }

  drop(person: Person): void {
    const scene = this.onStage ? this.scene : null
    const room = scene ? scene.room : roomAt(this.building, { x: person.x, y: person.y - GRAB_OFFSET })
    person.state = 'falling'
    person.fallSpeed = 0
    person.room = room
    person.then = null
    if (room) {
      const corner = this.building.rooms[room]
      person.x = clamp(person.x, corner.x + EDGE, corner.x + ROOM_WIDTH - EDGE)
      person.goal.y = corner.y + FLOOR
    } else {
      person.goal.y = this.building.ground
    }
    person.y = Math.min(person.y, person.goal.y)
    if (scene) person.then = () => this.returnToSpot(person, scene)
    else if (room) person.then = () => this.settleIn(person, room)
  }

  /** Throws a piece of baking on the rack by the dock. */
  toss(baker: CharacterId): void {
    const person = this.person(baker)
    const good = person.character.good
    if (!good) return
    const { x, y } = this.building.rooms.dock
    person.hop = HOP
    this.throwGood(good, person, { x: x + 64, y: y + 90 }, () => {
      if (this.rack.length < RACK_SPACES) this.rack.push(good)
    })
  }

  /** The driver gets in, and the truck leaves with everything on the rack. */
  sendTruck(): void {
    const driver = this.person('keg')
    if (!this.truck.isHome || driver.state === 'held' || driver.state === 'falling') return
    this.release(driver)
    this.walkTo(driver, 'dock', DRIVER_SEAT, () => {
      driver.state = 'away'
      this.rack.length = 0
      this.truck.depart(() => {
        this.delivery = null
        if (!this.open) return
        this.place(driver, 'dock', DRIVER_SEAT)
        keepBusy(driver, 'stand', 1)
        this.onSpeak(driver, 'backing up. beep.')
      })
    })
  }

  tick(seconds: number): void {
    const group = this.onStage ?? this.people
    for (const person of group) {
      const isDone = stepPerson(person, seconds, this.building.shaft, 1)
      if (isDone && !this.onStage && this.open) this.decide(person)
    }
    this.lift.step(group, seconds)
    this.tickPaper(seconds)
    this.flying.forEach((thing) => {
      thing.progress += seconds * 1.3
    })
    this.flying.filter(({ progress }) => progress >= 1).forEach(({ land }) => land())
    this.flying = this.flying.filter(({ progress }) => progress < 1)
    if (this.onStage) return
    this.truck.tick(seconds)
    this.startDelivery()
  }

  private isAvailable({ state }: Person): boolean {
    return state === 'busy' || state === 'walking'
  }

  private isDriving({ id }: Person): boolean {
    return id === 'keg' && !this.truck.isHome
  }

  private isMidDelivery(person: Person): boolean {
    if (!this.delivery) return false
    return this.delivery.loaded ? person.id === 'keg' : person.id === this.delivery.baker
  }

  /** Drops whatever they were doing. An interrupted delivery goes back in the queue. */
  private release(person: Person): void {
    if (this.delivery && !this.delivery.loaded && this.delivery.baker === person.id) {
      this.deliveries.unshift(person.id)
      this.delivery = null
    }
    person.station = null
    person.then = null
    person.item = null
    person.riding = false
    keepBusy(person, 'stand', between(0.2, 1.5))
  }

  private place(person: Person, room: RoomId, x: number): void {
    const corner = this.building.rooms[room]
    person.room = room
    person.x = corner.x + x
    person.y = corner.y + FLOOR
    person.goal = { x: person.x, y: person.y }
  }

  private placeAnywhere(person: Person): void {
    this.release(person)
    this.place(person, pick(INDOOR_ROOMS), between(50, 250))
  }

  private scatter(): void {
    this.truck.x = 0
    this.flying = []
    this.paper = []
    this.people.filter((person) => !this.isDriving(person)).forEach((person) => this.placeAnywhere(person))
  }

  private goHome(): void {
    this.paper = []
    this.people.forEach((person) => {
      this.release(person)
      person.state = 'away'
    })
    const sleeper = this.person(NIGHT_SLEEPER)
    this.place(sleeper, NIGHT_SLEEPER_SPOT.room, NIGHT_SLEEPER_SPOT.x)
    keepBusy(sleeper, 'nap', FOREVER)
  }

  private walkTo(person: Person, room: RoomId, x: number, then: () => void): void {
    const corner = this.building.rooms[room]
    person.room = room
    person.goal = { x: corner.x + x, y: corner.y + FLOOR }
    person.state = 'walking'
    person.then = then
  }

  /** A window spot on a station holds that station like any other use, so nobody joins them there afterwards. */
  private claimSpot(person: Person, room: RoomId, x: number, activity: Activity): void {
    person.station = STATIONS.find((s) => s.room === room && s.x === x && s.activity === activity) ?? null
  }

  private isFree(station: Station): boolean {
    return this.people.every((person) => person.station !== station)
  }

  private freeStations(kind: Pastime): Station[] {
    return STATIONS.filter((station) => station.kind === kind && this.isFree(station))
  }

  private use(person: Person, station: Station): void {
    this.release(person)
    person.station = station
    this.walkTo(person, station.room, station.x, () => {
      keepBusy(person, station.activity, between(...station.seconds))
      person.facing = station.facing
      person.item = station.item
    })
  }

  private doAt(person: Person, room: RoomId, x: number, activity: Activity, seconds: number, item: Good | null = null): void {
    this.release(person)
    this.walkTo(person, room, x, () => {
      person.item = item
      keepBusy(person, activity, seconds)
    })
  }

  private decide(person: Person): void {
    if (this.isMidDelivery(person)) {
      if (person.id === 'keg') this.sendTruck()
      return
    }
    if (this.working.has(person.id) && this.bake(person)) return
    if (person.id === 'leon' && Math.random() < VISIT_CHANCE && this.visitSomebody(person)) return
    this.relax(person)
  }

  private relax(person: Person): void {
    const partnerless = PAIR_STATIONS.filter((kind) => this.freeStations(kind).length === 1)
    if (partnerless.length > 0 && person.id !== 'leon' && Math.random() < PARTNER_CHANCE) return this.use(person, this.freeStations(partnerless[0])[0])
    const pastime = this.choosePastime(person)
    if (pastime === 'nap') return this.doAt(person, pick(NAP_ROOMS), between(120, 180), 'nap', between(12, 24))
    if (pastime === 'selfie') return this.doAt(person, pick(INDOOR_ROOMS), between(60, 240), 'selfie', 6, 'phone')
    if (pastime === 'pace' || pastime === null) return this.wander(person)
    this.use(person, pick(this.freeStations(pastime)))
  }

  /** One of their favourites, leaving out stations that are taken. */
  private choosePastime({ character }: Person): Pastime | null {
    const possible = Object.entries(character.likes).filter(([key]) => {
      const pastime = key as Pastime
      return pastime === 'nap' || pastime === 'selfie' || pastime === 'pace' || this.freeStations(pastime).length > 0
    })
    return pickWeighted<Pastime>(Object.fromEntries(possible))
  }

  private wander(person: Person): void {
    this.doAt(person, pick(INDOOR_ROOMS), between(50, 250), 'stand', between(2, 5))
  }

  /** Picks up an order, kneads it, takes it to the oven, and starts again for as long as the agent is working. */
  private bake(person: Person): boolean {
    const bench = pick(this.freeStations('bench'))
    if (!bench || !person.character.good) return false
    this.release(person)
    person.station = bench
    this.walkTo(person, 'orders', between(170, 240), () => {
      person.item = 'ticket'
      keepBusy(person, 'stand', 1, () => this.walkTo(person, bench.room, bench.x, () => this.knead(person, bench)))
    })
    return true
  }

  private knead(person: Person, bench: Station): void {
    person.item = null
    person.facing = bench.facing
    keepBusy(person, 'knead', between(14, 24), () => {
      person.item = 'dough'
      person.station = null
      this.walkTo(person, 'oven', between(40, 70), () => {
        person.item = null
        person.facing = 1
        keepBusy(person, 'talk', 5)
      })
    })
  }

  private visitSomebody(leon: Person): boolean {
    const busy = this.people.filter((p) => p !== leon && p.state === 'busy' && p.secondsLeft > 5 && p.room && p.room !== 'court')
    if (busy.length === 0) return false
    const host = pick(busy)
    if (!host.room) return false
    const x = host.x - this.building.rooms[host.room].x
    this.release(leon)
    leon.item = 'board'
    this.walkTo(leon, host.room, clamp(x + (x > ROOM_WIDTH / 2 ? -40 : 40), EDGE, ROOM_WIDTH - EDGE), () => this.chat(leon, host))
    return true
  }

  private chat(leon: Person, host: Person): void {
    leon.facing = host.x > leon.x ? 1 : -1
    if (host.state !== 'busy' || host.room !== leon.room) return keepBusy(leon, 'stand', 2)
    host.secondsLeft = Math.max(host.secondsLeft, 6)
    this.onSpeak(leon, pick(VISIT_LINES))
    keepBusy(leon, 'talk', 3, () => {
      this.speak(host)
      keepBusy(leon, 'talk', 3)
    })
  }

  private speak(person: Person): void {
    this.onSpeak(person, pick(person.character.lines))
  }

  private returnToSpot(person: Person, scene: WindowScene): void {
    const spot = scene.spots.find(({ id }) => id === person.id)
    if (this.scene !== scene || !spot || !this.open) return
    this.claimSpot(person, scene.room, spot.x, spot.activity)
    this.walkTo(person, scene.room, spot.x, () => {
      keepBusy(person, spot.activity, FOREVER)
      person.facing = spot.facing
      person.item = spot.item
    })
  }

  /** Dropped somewhere new: makes themselves at home. */
  private settleIn(person: Person, room: RoomId): void {
    if (!this.open) return keepBusy(person, 'nap', FOREVER)
    this.speak(person)
    const station = STATIONS.find((s) => s.room === room && s.kind !== 'bench' && this.isFree(s))
    if (station) this.use(person, station)
    else keepBusy(person, 'stand', 3)
  }

  private throwGood(good: Good, from: Person, to: Point, land: () => void): void {
    this.flying.push({ good, from: { x: from.x, y: from.y - 60 }, to, progress: 0, land })
  }

  private startDelivery(): void {
    if (this.delivery || !this.open || !this.truck.isHome) return
    const baker = this.deliveries.shift()
    if (!baker) return
    const person = this.person(baker)
    const good = person.character.good
    if (!good) return
    if (!this.isAvailable(person)) {
      this.deliveries.push(baker)
      return
    }
    this.release(person)
    const delivery = { baker, loaded: false }
    this.delivery = delivery
    this.walkTo(person, 'oven', 60, () => {
      person.item = good
      this.walkTo(person, 'dock', 94, () => {
        const { x, y } = this.building.rooms.dock
        person.item = null
        delivery.loaded = true
        this.throwGood(good, person, { x: x + TRUCK_DOOR.x, y: y + TRUCK_DOOR.y }, () => this.sendTruck())
      })
    })
  }

  private tickPaper(seconds: number): void {
    this.paper.forEach((ball) => {
      ball.progress = Math.min(1, ball.progress + seconds * 1.5)
    })
    const thrower = (this.onStage ?? this.people).find(({ state, activity }) => state === 'busy' && activity === 'throw')
    if (!thrower) return
    this.throwIn -= seconds
    if (this.throwIn > 0) return
    this.throwIn = THROW_SECONDS
    const { x, y } = this.building.rooms.leon
    const scores = Math.random() < 0.55
    thrower.hop = HOP / 2
    const to = scores ? { x: x + BASKET.x, y: y + BASKET.y } : { x: x + BASKET.x + pick([-26, 22]), y: y + FLOOR - 4 }
    this.paper = [...this.paper, { from: { x: thrower.x + 12, y: thrower.y - 46 }, to, progress: 0, scores }].slice(-PAPER_KEPT)
  }
}

function pickWeighted<K extends string>(weights: Partial<Record<K, number>>): K | null {
  const entries = Object.entries(weights) as [K, number][]
  let left = Math.random() * entries.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [key, weight] of entries) {
    left -= weight
    if (left <= 0) return key
  }
  return null
}
