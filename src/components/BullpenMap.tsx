import type { BullpenSnapshot, BullpenWorker, BullpenWorkerState } from '../types/bullpen'

/** A snapshot older than this is shown as stale ("last seen"), since Bullpen pushes on each heartbeat. */
export const STALE_AFTER_MS = 30 * 60_000

const STATE_MARKERS: Record<BullpenWorkerState, string> = {
  idle: '○',
  working: '●',
  blocked: '!',
}

interface BullpenMapProps {
  snapshot: BullpenSnapshot | null
  receivedAt: string | null
  loading: boolean
  /** Injected for tests; defaults to the current time. */
  now?: number
}

function formatAge(receivedAt: string, now: number): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(receivedAt)) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function Desk({ worker }: { worker: BullpenWorker }) {
  const blocked = worker.state === 'blocked'
  return (
    <li
      className={`border px-3 py-2 space-y-1 ${blocked ? 'border-error' : 'border-border'}`}
      aria-label={`${worker.name.toLowerCase()}: ${worker.state}`}
    >
      <p className="flex items-baseline justify-between gap-2">
        <span className="text-content font-medium truncate">{worker.name.toLowerCase()}</span>
        <span className={`text-xs whitespace-nowrap ${blocked ? 'text-error' : 'text-content-muted'}`}>
          <span aria-hidden="true" className={worker.state === 'working' ? 'motion-safe:animate-pulse' : ''}>
            {STATE_MARKERS[worker.state]}
          </span>{' '}
          {worker.state}
        </span>
      </p>
      <p className="text-xs text-content-muted truncate">{worker.project ? worker.project.toLowerCase() : '—'}</p>
    </li>
  )
}

function Placeholder({ message }: { message: string }) {
  return (
    <div className="border border-dashed border-border px-4 py-8 text-center text-sm text-content-muted">
      {message}
    </div>
  )
}

/** 2D floor plan of the Bullpen office, built only from the public snapshot. */
export default function BullpenMap({ snapshot, receivedAt, loading, now = Date.now() }: BullpenMapProps) {
  if (loading && !snapshot) return <Placeholder message="checking in with the bullpen…" />
  if (!snapshot || !receivedAt) return <Placeholder message="the bullpen hasn't checked in yet. the map appears once leon sends a snapshot." />

  const stale = now - Date.parse(receivedAt) > STALE_AFTER_MS
  const age = formatAge(receivedAt, now)

  return (
    <div className={`space-y-3 ${stale ? 'opacity-60' : ''}`}>
      {snapshot.workers.length === 0 ? (
        <Placeholder message="the office is empty right now." />
      ) : (
        <ul className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
          {snapshot.workers.map((worker) => (
            <Desk key={worker.id} worker={worker} />
          ))}
        </ul>
      )}
      <p className="text-xs text-content-muted">
        today: {snapshot.today.ticketsDone} tickets done · {snapshot.today.deploys} deploys ·{' '}
        {stale ? `last seen ${age}` : `updated ${age}`}
      </p>
    </div>
  )
}
