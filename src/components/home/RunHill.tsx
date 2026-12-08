import { useState } from 'react'
import { contactLinks } from '../../config/navigation'
import { runs } from '../../config/runs'

const HILL_HEIGHT = 100

/** Svg path of a filled hill, one unit wide per sample. */
function hillPath(shape: number[]): string {
  const ridge = shape.map((height, x) => `L${x} ${((1 - height) * HILL_HEIGHT).toFixed(1)}`).join('')
  return `M0 ${HILL_HEIGHT}${ridge}L${shape.length - 1} ${HILL_HEIGHT}Z`
}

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

/** The bottom of the homepage: a hill made from a real run, with the contact links dug into it. */
export default function RunHill() {
  const [index, setIndex] = useState(0)
  const run = runs[index]
  if (!run) return null

  return (
    <div className="run-hill">
      <svg aria-hidden="true" viewBox={`0 0 ${run.shape.length - 1} ${HILL_HEIGHT}`} preserveAspectRatio="none" className="-mb-px block h-28 w-full fill-hill">
        <path d={hillPath(run.shape)} />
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
