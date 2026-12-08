import type { Crew } from './crew'
import type { Replay, ReplayBeat } from './replay'

const BENCHES = 4
const LOOK_AHEAD_SECONDS = 6
const MAX_TOSSED = 3
const BEATS_PER_TRUCK = 8

/** Acts out a replay: the bakers who are up next knead, then throw their baking to the dock. */
export class ReplayShow {
  private time = 0
  private played = 0

  constructor(private readonly crew: Crew, private readonly replay: Replay, private readonly onBeat: (beat: ReplayBeat) => void) {
    crew.replaying = true
    crew.rack.length = 0
    crew.setOpen(true)
  }

  /** From 0 to 1. */
  get progress(): number {
    return Math.min(1, this.time / this.replay.seconds)
  }

  /** Returns false when it is over. */
  tick(seconds: number): boolean {
    this.time += seconds
    const { beats } = this.replay
    while (this.played < beats.length && beats[this.played].at <= this.time) this.play(beats[this.played])
    const upNext = beats.slice(this.played).filter(({ at }) => at < this.time + LOOK_AHEAD_SECONDS)
    const bakers = new Set(upNext.flatMap(({ bakers: all }) => all.slice(0, MAX_TOSSED).map(({ id }) => id)))
    this.crew.setWorking(new Set([...bakers].slice(0, BENCHES)))
    return this.time < this.replay.seconds
  }

  private play(beat: ReplayBeat): void {
    this.played += 1
    beat.bakers.slice(0, MAX_TOSSED).forEach(({ id }) => this.crew.toss(id))
    this.onBeat(beat)
    const isLast = this.played === this.replay.beats.length
    if (isLast || this.played % BEATS_PER_TRUCK === 0) this.crew.sendTruck()
  }
}
