import type { RunSummary } from '../lib/runs/runLog'
import { apiJson } from './api'

export async function getRunSummary(): Promise<RunSummary | null> {
  const { runs } = await apiJson<{ runs: RunSummary | null }>('/runs', 'Failed to fetch runs')
  return runs
}
