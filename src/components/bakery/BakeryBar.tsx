import { useEffect, useRef } from 'react'
import { usePage } from '../../contexts/PageContext'
import { REPLAY_WINDOWS, type ReplayId } from '../../lib/bakery/replay'

interface BakeryBarProps {
  /** What is going on, or what the replay is showing. */
  status: string
  playing: ReplayId | null
  /** What the one-day replay is called: the log may not reach yesterday. */
  dayLabel: string
  onBack: () => void
  onStaff: () => void
  onPlay: (id: ReplayId) => void
  onStop: () => void
}

/** Controls under the whole bakery. */
export default function BakeryBar({ status, playing, dayLabel, onBack, onStaff, onPlay, onStop }: BakeryBarProps) {
  const { still, setStill } = usePage()
  const backRef = useRef<HTMLButtonElement>(null)
  useEffect(() => backRef.current?.focus({ preventScroll: true }), [])

  return (
    <div className="bakery-bar">
      <div className="flex flex-wrap items-center justify-between gap-x-5">
        <button ref={backRef} type="button" onClick={onBack} className="text-link min-h-[44px]">back</button>
        <button type="button" onClick={onStaff} className="text-link min-h-[44px]">meet the staff</button>
        <button type="button" onClick={() => setStill(!still)} className="text-link min-h-[44px]">{still ? 'move again' : 'hold still'}</button>
      </div>
      <p aria-live="polite" className="bakery-status">{status}</p>
      <p id="replays" className="text-sm font-semibold">replay real work</p>
      <div role="group" aria-labelledby="replays" className="bakery-replays">
        {REPLAY_WINDOWS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={playing === id} onClick={() => (playing === id ? onStop() : onPlay(id))} className="bakery-replay">
            {playing === id ? 'stop' : id === 'day' ? dayLabel : label}
          </button>
        ))}
      </div>
    </div>
  )
}
