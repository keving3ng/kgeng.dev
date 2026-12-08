import { useCallback, useState } from 'react'
import { SHIP_LOG_ENDS, shipLog } from '../config/shipLog'
import { usePage } from '../contexts/PageContext'
import type { Bakery } from '../lib/bakery/bakery'
import { daysBefore, planReplay, REPLAY_WINDOWS, type Replay, type ReplayBeat, type ReplayId } from '../lib/bakery/replay'
import { describeBeat, describeEnd, describeStart, formatDay } from '../lib/bakery/wording'

interface ReplayControls {
  playing: ReplayId | null
  /** Null when there is nothing to say about a replay. */
  caption: string | null
  dayLabel: string
  play: (bakery: Bakery | null, id: ReplayId) => void
  stop: (bakery: Bakery | null) => void
  onBeat: (beat: ReplayBeat) => void
  onEnd: () => void
}

const localToday = (): string => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

/** Replays end on the last day in the ship log, so they still play when it is a little old. */
export function useReplay(): ReplayControls {
  const { still } = usePage()
  const [current, setCurrent] = useState<{ id: ReplayId; replay: Replay } | null>(null)
  const [caption, setCaption] = useState<string | null>(null)
  const today = localToday()
  const coversYesterday = SHIP_LOG_ENDS >= daysBefore(today, 1)

  const play = (bakery: Bakery | null, id: ReplayId): void => {
    const days = REPLAY_WINDOWS.find((option) => option.id === id)?.days ?? 1
    const replay = planReplay(shipLog, days, SHIP_LOG_ENDS)
    if (still || !bakery || replay.total === 0) {
      setCaption(describeEnd(replay, today))
      return
    }
    setCurrent({ id, replay })
    setCaption(describeStart(replay, today))
    bakery.play(replay)
  }

  const stop = useCallback((bakery: Bakery | null): void => {
    setCurrent(null)
    setCaption(null)
    bakery?.play(null)
  }, [])

  return {
    playing: current?.id ?? null,
    caption,
    dayLabel: coversYesterday ? 'yesterday' : formatDay(SHIP_LOG_ENDS, today),
    play,
    stop,
    onBeat: (beat) => setCaption(describeBeat(beat, today)),
    onEnd: () => {
      if (current) setCaption(describeEnd(current.replay, today))
      setCurrent(null)
    },
  }
}
