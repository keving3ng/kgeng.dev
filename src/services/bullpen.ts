import type { BullpenSnapshotResponse } from '../types/bullpen'
import { apiJson } from './api'

export function getBullpenSnapshot(): Promise<BullpenSnapshotResponse> {
  return apiJson('/bullpen-snapshot', 'Failed to fetch bullpen snapshot')
}
