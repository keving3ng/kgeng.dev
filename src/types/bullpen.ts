/** Public Bullpen office snapshot v1 served by GET /api/bullpen-snapshot (schema: functions/api/bullpen/_snapshotSchema.ts). */

export type BullpenAgentRole = 'chief_of_staff' | 'triage' | 'coordinator'
export type BullpenAgentState = 'idle' | 'working' | 'blocked' | 'paused'

export interface BullpenAgent {
  id: string
  role: BullpenAgentRole
  state: BullpenAgentState
  /** A `projects[].key`, or null. */
  project: string | null
  since: string
}

export interface BullpenProject {
  key: string
  label: string
  ready: number
  running: boolean
  last_shipped_at: string | null
}

export interface BullpenSnapshot {
  version: 1
  generated_at: string
  agents: BullpenAgent[]
  projects: BullpenProject[]
  totals: { shipped_24h: number; runs_24h: number; triaged_24h: number }
  /** Mail room: notes Leon delivered to Kevin today. Count only; absent until Bullpen sends it. */
  mail?: { delivered_today: number }
}

export interface BullpenSnapshotResponse {
  /** Null until Bullpen pushes its first snapshot. */
  snapshot: BullpenSnapshot | null
  receivedAt: string | null
}
