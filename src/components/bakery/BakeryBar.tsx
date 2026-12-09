import { useEffect, useRef } from 'react'

interface BakeryBarProps {
  /** What is going on right now. */
  status: string
  onBack: () => void
  onStaff: () => void
}

/** Controls under the whole bakery. */
export default function BakeryBar({ status, onBack, onStaff }: BakeryBarProps) {
  const backRef = useRef<HTMLButtonElement>(null)
  useEffect(() => backRef.current?.focus({ preventScroll: true }), [])

  return (
    <div className="bakery-bar">
      <div className="flex flex-wrap items-center gap-x-6">
        <button ref={backRef} type="button" onClick={onBack} className="text-link min-h-[44px]">back</button>
        <button type="button" onClick={onStaff} className="text-link min-h-[44px]">meet the staff</button>
      </div>
      <p aria-live="polite" className="bakery-status">{status}</p>
    </div>
  )
}
