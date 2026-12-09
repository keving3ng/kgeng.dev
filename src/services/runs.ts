import type { RunSummary } from '../lib/runs/runLog'
import { apiJson } from './api'

/** This year's running and the newest runs for the hill, or `null` before any run has been sent. */
export async function getRunSummary(): Promise<RunSummary | null> {
  const { runs } = await apiJson<{ runs: RunSummary | null }>('/runs', 'Failed to fetch runs')
  return runs
}
