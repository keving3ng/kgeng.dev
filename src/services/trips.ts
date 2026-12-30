import type { SpotBucket, SpotImage, TripDetailData, TripRegion, TripSpot, TripSummary } from '../types/trip'
import { apiFetch, apiJson } from './api'

const tripPath = (slug: string) => `/trips/${encodeURIComponent(slug)}`

interface RegionFields {
  name: string
  summary?: string | null
  color: string
  mapRegionKeys?: string[]
  centerLat?: number | null
  centerLng?: number | null
}

interface SpotFields {
  regionId: string
  name: string
  bucket: SpotBucket
  recommended?: boolean
  category?: string | null
  note?: string | null
  url?: string | null
  lat?: number | null
  lng?: number | null
}

export async function verifyTripAdmin(token: string): Promise<boolean> {
  const response = await fetch('/api/trips/auth', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
  if (response.ok) return true
  if (response.status === 401) return false
  const body = (await response.json().catch(() => null)) as { error?: string } | null
  throw new Error(body?.error || 'failed to verify passcode')
}

export function getTrips(): Promise<TripSummary[]> {
  return apiJson('/trips', 'failed to fetch trips')
}

export function createTrip(
  token: string,
  payload: { title: string; subtitle?: string; country?: string },
): Promise<{ id: string; slug: string; title: string }> {
  return apiJson('/trips', 'failed to create trip', { method: 'POST', token, json: payload })
}

export function getTrip(slug: string): Promise<TripDetailData> {
  return apiJson(tripPath(slug), 'failed to fetch trip')
}

export function createRegion(token: string, tripSlug: string, payload: RegionFields): Promise<TripRegion> {
  return apiJson(`${tripPath(tripSlug)}/regions`, 'failed to create region', {
    method: 'POST',
    token,
    json: payload,
  })
}

export async function updateRegion(
  token: string,
  tripSlug: string,
  payload: { id: string } & Partial<RegionFields>,
): Promise<void> {
  await apiFetch(`${tripPath(tripSlug)}/regions`, 'failed to update region', {
    method: 'PATCH',
    token,
    json: payload,
  })
}

export async function reorderRegions(token: string, tripSlug: string, orderedIds: string[]): Promise<void> {
  await apiFetch(`${tripPath(tripSlug)}/regions`, 'failed to reorder regions', {
    method: 'PATCH',
    token,
    json: { orderedIds },
  })
}

export async function deleteRegion(token: string, tripSlug: string, id: string): Promise<void> {
  await apiFetch(`${tripPath(tripSlug)}/regions?id=${encodeURIComponent(id)}`, 'failed to delete region', {
    method: 'DELETE',
    token,
  })
}

export function createSpot(token: string, tripSlug: string, payload: SpotFields): Promise<TripSpot> {
  return apiJson(`${tripPath(tripSlug)}/spots`, 'failed to create spot', {
    method: 'POST',
    token,
    json: payload,
  })
}

export async function updateSpot(
  token: string,
  tripSlug: string,
  payload: { id: string } & Partial<SpotFields>,
): Promise<void> {
  await apiFetch(`${tripPath(tripSlug)}/spots`, 'failed to update spot', {
    method: 'PATCH',
    token,
    json: payload,
  })
}

export async function reorderSpots(
  token: string,
  tripSlug: string,
  reorder: Array<{ id: string; bucket: SpotBucket; sortOrder: number }>,
): Promise<void> {
  await apiFetch(`${tripPath(tripSlug)}/spots`, 'failed to reorder spots', {
    method: 'PATCH',
    token,
    json: { reorder },
  })
}

export async function deleteSpot(token: string, tripSlug: string, id: string): Promise<void> {
  await apiFetch(`${tripPath(tripSlug)}/spots?id=${encodeURIComponent(id)}`, 'failed to delete spot', {
    method: 'DELETE',
    token,
  })
}

export interface ImportedMapsSpot {
  name: string
  url: string
  lat: number | null
  lng: number | null
  note: string | null
}

export interface MapsImportResult {
  kind: 'place' | 'list'
  listTitle: string | null
  sourceUrl: string
  spots: ImportedMapsSpot[]
}

export function importGoogleMapsUrl(token: string, url: string): Promise<MapsImportResult> {
  return apiJson('/trips/maps-import', 'failed to import google maps link', {
    method: 'POST',
    token,
    json: { url },
  })
}

export function uploadSpotImage(token: string, spotId: string, file: File, caption?: string): Promise<SpotImage> {
  const form = new FormData()
  form.append('spotId', spotId)
  form.append('file', file)
  if (caption?.trim()) form.append('caption', caption.trim())
  return apiJson('/trips/images', 'failed to upload image', { method: 'POST', token, form })
}

export async function deleteSpotImage(token: string, imageId: string): Promise<void> {
  await apiFetch(`/trips/images?id=${encodeURIComponent(imageId)}`, 'failed to delete image', {
    method: 'DELETE',
    token,
  })
}
