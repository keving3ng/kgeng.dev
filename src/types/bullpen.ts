/** Public Bullpen office snapshot served by GET /api/bullpen-snapshot (schema: functions/api/bullpen/_snapshotSchema.ts). */

export type BullpenWorkerState = 'idle' | 'working' | 'blocked'

export interface BullpenWorker {
  id: string
  name: string
  state: BullpenWorkerState
  project?: string
}

export interface BullpenSnapshot {
  generatedAt: string
  workers: BullpenWorker[]
  today: { ticketsDone: number; deploys: number }
}

export interface BullpenSnapshotResponse {
  /** Null until Bullpen pushes its first snapshot. */
  snapshot: BullpenSnapshot | null
  receivedAt: string | null
}
