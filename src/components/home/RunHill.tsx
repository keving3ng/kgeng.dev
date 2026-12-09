import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { contactLinks } from '../../config/navigation'
import { usePage } from '../../contexts/PageContext'
import { createHill, HILL_HEIGHT, hillPath, type Hill } from '../../lib/living/hill'

import type { Run } from '../../lib/runs/runLog'

interface StepButtonProps {
  label: string
  symbol: string
  disabled: boolean
  onClick: () => void
}

function StepButton({ label, symbol, disabled, onClick }: StepButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="h-12 w-12 shrink-0 rounded-full bg-on-hill text-3xl font-bold leading-none text-hill disabled:opacity-40"
    >
      {symbol}
    </button>
  )
}

/** Draws the hill into `pathRef`: melting from run to run, or switching at once when the page holds still. */
function useHill(shape: number[], firstShape: number[], still: boolean) {
  const pathRef = useRef<SVGPathElement>(null)
  const hillRef = useRef<Hill | null>(null)
  // The hill is made once per list of runs: RunningSection remounts this component when the list changes.
  const firstShapeRef = useRef(firstShape)
  const { body } = usePage()

  useEffect(() => {
    if (!pathRef.current || still) return
    const hill = createHill(pathRef.current, firstShapeRef.current)
    hillRef.current = hill
    body.hill = hill
    return () => {
      hill.stop()
      hillRef.current = null
      body.hill = null
    }
  }, [still, body])

  useEffect(() => {
    if (hillRef.current) hillRef.current.morphTo(shape)
    else pathRef.current?.setAttribute('d', hillPath(shape))
  }, [shape, still])

  const dent = (event: MouseEvent<SVGSVGElement>): void => {
    const box = event.currentTarget.getBoundingClientRect()
    hillRef.current?.dent((event.clientX - box.left) / box.width)
  }
  return { pathRef, dent }
}

/** The bottom of the homepage: a hill made from a real run, with the contact links dug into it. */
export default function RunHill({ runs }: { runs: Run[] }) {
  const [index, setIndex] = useState(0)
  const run = runs[index]
  const firstShape = runs[0]?.shape ?? []
  const { still } = usePage()
  const { pathRef, dent } = useHill(run?.shape ?? firstShape, firstShape, still)
  if (!run) return null

  return (
    <div className="run-hill">
      <svg data-hill="" aria-hidden="true" onClick={dent} viewBox={`0 0 ${run.shape.length - 1} ${HILL_HEIGHT}`} preserveAspectRatio="none" className="-mb-px block h-28 w-full cursor-pointer fill-hill touch-manipulation">
        <path ref={pathRef} d={hillPath(firstShape)} />
      </svg>
      <div className="run-hill-ground space-y-5 bg-hill pt-6 text-on-hill">
        <div className="flex max-w-md items-center gap-3">
          <StepButton label="newer run" symbol="‹" disabled={index === 0} onClick={() => setIndex(index - 1)} />
          <p aria-live="polite" className="flex-1 text-center">
            <b className="block">{run.title}</b>
            {run.detail}
          </p>
          <StepButton label="older run" symbol="›" disabled={index === runs.length - 1} onClick={() => setIndex(index + 1)} />
        </div>
        <p>this hill is a real run. height outdoors, speed on a treadmill.</p>
        <ul className="flex flex-wrap gap-x-6">
          {contactLinks.map(({ label, url }) => (
            <li key={url}><a href={url} className="text-link inline-flex min-h-[44px] items-center">{label}</a></li>
          ))}
        </ul>
      </div>
    </div>
  )
}
