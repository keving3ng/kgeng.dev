import type { BullpenAgent, BullpenAgentRole, BullpenAgentState, BullpenProject, BullpenSnapshot } from '../types/bullpen'
import { formatAge, orderDesks } from '../lib/bullpenLayout'

/** Bullpen pushes every 30 min; a snapshot generated longer ago than this is shown as stale. */
export const STALE_AFTER_MS = 90 * 60_000

const STATE_MARKERS: Record<BullpenAgentState, string> = {
  idle: '○',
  working: '●',
  blocked: '!',
  paused: '‖',
}

const ROLE_LABELS: Record<BullpenAgentRole, string> = {
  chief_of_staff: 'chief of staff',
  triage: 'triage',
  coordinator: 'coordinator',
}

interface BullpenMapProps {
  snapshot: BullpenSnapshot | null
  loading: boolean
  /** Injected for tests; defaults to the current time. */
  now?: number
}

function Desk({ agent, projectLabel, now }: { agent: BullpenAgent; projectLabel: string | null; now: number }) {
  const blocked = agent.state === 'blocked'
  return (
    <li className={`border px-3 py-2 space-y-1 ${blocked ? 'border-error' : 'border-border'}`} aria-label={`${agent.id}: ${agent.state}`}>
      <p className="flex items-baseline justify-between gap-2">
        <span className="text-content font-medium truncate">{agent.id}</span>
        <span className={`text-xs whitespace-nowrap ${blocked ? 'text-error' : 'text-content-muted'}`}>
          <span aria-hidden="true" className={agent.state === 'working' ? 'motion-safe:animate-pulse' : ''}>
            {STATE_MARKERS[agent.state]}
          </span>{' '}
          {agent.state}
        </span>
      </p>
      <p className="text-xs text-content-muted truncate">
        {ROLE_LABELS[agent.role]} · {projectLabel ? projectLabel.toLowerCase() : '—'}
      </p>
      <p className="text-xs text-content-muted">since {formatAge(agent.since, now)}</p>
    </li>
  )
}

function ProjectRow({ project, now }: { project: BullpenProject; now: number }) {
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-4">
      <span className="text-content truncate">
        {project.label.toLowerCase()}
        {project.running && <span className="text-content-muted"> · running</span>}
      </span>
      <span className="text-right text-content-muted whitespace-nowrap">
        {project.ready} ready · {project.last_shipped_at ? `shipped ${formatAge(project.last_shipped_at, now)}` : 'not shipped yet'}
      </span>
    </li>
  )
}

/** Most envelopes drawn on Kevin's desk; the count text carries the exact number. */
const MAX_DESK_ENVELOPES = 5

/**
 * Mail room (docs/mail-room.md, build ticket 5): an envelope walks from the mail slot to Kevin's desk
 * when Leon has delivered notes today. Built from a single public count; no note content exists here.
 */
function MailRoute({ deliveredToday }: { deliveredToday: number }) {
  const hasMail = deliveredToday > 0
  const summary = hasMail
    ? `${deliveredToday} ${deliveredToday === 1 ? 'note' : 'notes'} delivered to kevin today`
    : 'no notes delivered today'
  return (
    <div role="group" aria-label="mail room" className="space-y-1 text-xs text-content-muted">
      <div className="flex items-center gap-2">
        <span className="whitespace-nowrap">mail slot</span>
        <span aria-hidden="true" className="relative flex-1 h-4 border-b border-dashed border-border">
          {hasMail && <span data-testid="walking-envelope" className="mail-envelope-walk absolute bottom-0 text-content">✉</span>}
        </span>
        <span className="whitespace-nowrap">
          kevin's desk
          {hasMail && (
            <span aria-hidden="true" className="text-content">
              {' '}
              {'✉'.repeat(Math.min(deliveredToday, MAX_DESK_ENVELOPES))}
            </span>
          )}
        </span>
      </div>
      <p>{summary}</p>
    </div>
  )
}

function Placeholder({ message }: { message: string }) {
  return (
    <div className="border border-dashed border-border px-4 py-8 text-center text-sm text-content-muted">{message}</div>
  )
}

/** 2D floor plan of the Bullpen office, built only from the public snapshot. */
export default function BullpenMap({ snapshot, loading, now = Date.now() }: BullpenMapProps) {
  if (loading && !snapshot) return <Placeholder message="checking in with the bullpen…" />
  if (!snapshot) return <Placeholder message="the bullpen hasn't checked in yet. the map appears once leon sends a snapshot." />

  const stale = now - Date.parse(snapshot.generated_at) > STALE_AFTER_MS
  const age = formatAge(snapshot.generated_at, now)
  const projectLabels = new Map(snapshot.projects.map((p) => [p.key, p.label]))
  const { shipped_24h, runs_24h, triaged_24h } = snapshot.totals

  return (
    <div className={`space-y-4 ${stale ? 'opacity-60' : ''}`}>
      {snapshot.agents.length === 0 ? (
        <Placeholder message="the office is empty right now." />
      ) : (
        <ul className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
          {orderDesks(snapshot.agents).map((agent) => (
            <Desk key={agent.id} agent={agent} projectLabel={agent.project ? projectLabels.get(agent.project) ?? null : null} now={now} />
          ))}
        </ul>
      )}
      {snapshot.projects.length > 0 && (
        <ul aria-label="projects" className="space-y-1 text-sm">
          {snapshot.projects.map((project) => (
            <ProjectRow key={project.key} project={project} now={now} />
          ))}
        </ul>
      )}
      {snapshot.mail && <MailRoute deliveredToday={snapshot.mail.delivered_today} />}
      <p className="text-xs text-content-muted">
        last 24h: {shipped_24h} shipped · {runs_24h} runs · {triaged_24h} triaged · {stale ? `last seen ${age}` : `updated ${age}`}
      </p>
    </div>
  )
}
