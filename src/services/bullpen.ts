import type { BullpenSnapshotResponse } from '../types/bullpen'

export async function getBullpenSnapshot(): Promise<BullpenSnapshotResponse> {
  const response = await fetch('/api/bullpen-snapshot')
  if (!response.ok) {
    throw new Error('Failed to fetch bullpen snapshot')
  }
  return response.json()
}
