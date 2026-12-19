export type BullpenAgentRole = 'chief_of_staff' | 'triage' | 'coordinator'
export type BullpenAgentState = 'idle' | 'working' | 'blocked' | 'paused'

export interface BullpenAgent {
  id: string
  role: BullpenAgentRole
  state: BullpenAgentState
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
  mail?: { delivered_today: number }
}

export interface BullpenSnapshotResponse {
  snapshot: BullpenSnapshot | null
  receivedAt: string | null
}
