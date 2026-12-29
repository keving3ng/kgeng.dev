import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import TaiwanRegionMap from '../components/trips/TaiwanRegionMap'
import RegionPinMap from '../components/trips/RegionPinMap'
import SpotCard from '../components/trips/SpotCard'
import { useTripAdmin } from '../hooks/useTripAdmin'
import {
  createRegion,
  createSpot,
  deleteRegion,
  deleteSpot,
  deleteSpotImage,
  getTrip,
  importGoogleMapsUrl,
  reorderRegions,
  reorderSpots,
  updateRegion,
  updateSpot,
  uploadSpotImage,
  type ImportedMapsSpot,
} from '../services/trips'
import { paths } from '../config/paths'
import {
  BUCKET_META,
  REGION_PALETTE,
  SPOT_BUCKETS,
  type SpotBucket,
  type SpotImage,
  type TripDetailData,
  type TripRegion,
  type TripSpot,
} from '../types/trip'

function findNearestRegionId(
  lat: number | null,
  lng: number | null,
  regions: TripRegion[],
  fallbackId: string,
): string {
  if (lat === null || lng === null) return fallbackId
  let bestId = fallbackId
  let bestDist = Number.POSITIVE_INFINITY
  for (const r of regions) {
    if (r.centerLat === null || r.centerLng === null) continue
    const dLat = r.centerLat - lat
    const dLng = r.centerLng - lng
    const dist = dLat * dLat + dLng * dLng
    if (dist < bestDist) {
      bestDist = dist
      bestId = r.id
    }
  }
  return bestId
}

function insertAt<T>(items: T[], index: number, item: T): T[] {
  return [...items.slice(0, index), item, ...items.slice(index)]
}

function restoreSpotOrder(current: TripSpot[], previous: TripSpot[]): TripSpot[] {
  const before = new Map(previous.map((spot, index) => [spot.id, { spot, index }]))
  return current
    .map((spot) => {
      const old = before.get(spot.id)?.spot
      return old ? { ...spot, bucket: old.bucket, recommended: old.recommended, sortOrder: old.sortOrder } : spot
    })
    .sort((a, b) => (before.get(a.id)?.index ?? current.length) - (before.get(b.id)?.index ?? current.length))
}

export default function TripDetail() {
  const { slug = 'taiwan' } = useParams<{ slug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const regionParam = searchParams.get('region')

  const [data, setData] = useState<TripDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editError, setEditError] = useState<string | null>(null)

  const { token, isAuthenticated, editMode, setEditMode, lock } = useTripAdmin()

  const [activeSpotId, setActiveSpotId] = useState<string | null>(null)
  const [lightboxImage, setLightboxImage] = useState<SpotImage | null>(null)
  const [pickingSpotId, setPickingSpotId] = useState<string | null>(null)
  const [showPinMapInEdit, setShowPinMapInEdit] = useState(false)

  const [paintingRegionId, setPaintingRegionId] = useState<string | null>(null)
  const [draggedRegionId, setDraggedRegionId] = useState<string | null>(null)
  const [newRegionName, setNewRegionName] = useState('')
  const [newRegionSummary, setNewRegionSummary] = useState('')
  const [newRegionColor, setNewRegionColor] = useState<string>(REGION_PALETTE[0])
  const [creatingRegion, setCreatingRegion] = useState(false)

  const [draggedSpot, setDraggedSpot] = useState<{ id: string; bucket: SpotBucket } | null>(null)
  const [dropBucket, setDropBucket] = useState<SpotBucket | null>(null)

  const [addingBucket, setAddingBucket] = useState<SpotBucket | null>(null)
  const [newSpotMapsUrl, setNewSpotMapsUrl] = useState('')
  const [newSpotName, setNewSpotName] = useState('')
  const [newSpotRecommended, setNewSpotRecommended] = useState(false)
  const [newSpotCategory, setNewSpotCategory] = useState('')
  const [newSpotNote, setNewSpotNote] = useState('')
  const [newSpotUrl, setNewSpotUrl] = useState('')
  const [newSpotLat, setNewSpotLat] = useState<number | null>(null)
  const [newSpotLng, setNewSpotLng] = useState<number | null>(null)
  const [creatingSpot, setCreatingSpot] = useState(false)
  const [mapsFillLoading, setMapsFillLoading] = useState(false)
  const [mapsFillError, setMapsFillError] = useState<string | null>(null)

  const [showMapsListImport, setShowMapsListImport] = useState(false)
  const [mapsListUrl, setMapsListUrl] = useState('')
  const [mapsListTitle, setMapsListTitle] = useState<string | null>(null)
  const [mapsListSpots, setMapsListSpots] = useState<
    Array<ImportedMapsSpot & { selected: boolean; regionId: string }>
  >([])
  const [mapsListBucket, setMapsListBucket] = useState<SpotBucket>('saved')
  const [mapsListRecommended, setMapsListRecommended] = useState(false)
  const [mapsListLoading, setMapsListLoading] = useState(false)
  const [mapsListImporting, setMapsListImporting] = useState(false)
  const [mapsListError, setMapsListError] = useState<string | null>(null)

  const loadTrip = useCallback(() => {
    setLoading(true)
    getTrip(slug)
      .then((res) => {
        setData(res)
        setError(null)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'failed to load trip'))
      .finally(() => setLoading(false))
  }, [slug])

  useEffect(() => {
    loadTrip()
  }, [loadTrip])

  const selectedRegion = useMemo<TripRegion | null>(() => {
    if (!data || !regionParam) return null
    return data.regions.find((r) => r.id === regionParam || r.slug === regionParam) ?? null
  }, [data, regionParam])

  const selectRegion = useCallback(
    (regionId: string | null) => {
      setActiveSpotId(null)
      setPickingSpotId(null)
      setAddingBucket(null)
      if (!regionId || !data) {
        setSearchParams({})
        return
      }
      const target = data.regions.find((r) => r.id === regionId)
      setSearchParams({ region: target?.slug ?? regionId })
    },
    [data, setSearchParams],
  )

  const updateRegions = (update: (regions: TripRegion[]) => TripRegion[]) => {
    setData((prev) => prev && { ...prev, regions: update(prev.regions) })
  }

  const patchRegion = (regionId: string, update: (region: TripRegion) => TripRegion) => {
    updateRegions((regions) => regions.map((r) => (r.id === regionId ? update(r) : r)))
  }

  const updateRegionSpots = (regionId: string, update: (spots: TripSpot[]) => TripSpot[]) => {
    patchRegion(regionId, (r) => ({ ...r, spots: update(r.spots) }))
  }

  const updateSelectedSpot = (spotId: string, update: (spot: TripSpot) => TripSpot) => {
    if (!selectedRegion) return
    updateRegionSpots(selectedRegion.id, (spots) => spots.map((s) => (s.id === spotId ? update(s) : s)))
  }

  const runEdit = async (request: () => Promise<void>, rollBack?: () => void): Promise<boolean> => {
    setEditError(null)
    try {
      await request()
      return true
    } catch (err) {
      rollBack?.()
      setEditError(err instanceof Error ? err.message.toLowerCase() : 'failed to save the change')
      return false
    }
  }

  const handleToggleMapCounty = async (regionId: string, countyKey: string) => {
    if (!token || !data) return
    const region = data.regions.find((r) => r.id === regionId)
    if (!region) return

    const exists = region.mapRegionKeys.includes(countyKey)
    const nextKeys = exists
      ? region.mapRegionKeys.filter((k) => k !== countyKey)
      : [...region.mapRegionKeys, countyKey]

    const donors = exists
      ? []
      : data.regions.filter((r) => r.id !== regionId && r.mapRegionKeys.includes(countyKey))
    const changes = [
      ...donors.map((r) => ({
        id: r.id,
        before: r.mapRegionKeys,
        after: r.mapRegionKeys.filter((k) => k !== countyKey),
      })),
      { id: regionId, before: region.mapRegionKeys, after: nextKeys },
    ]
    changes.forEach((change) => patchRegion(change.id, (r) => ({ ...r, mapRegionKeys: change.after })))

    const saved = new Set<string>()
    await runEdit(
      async () => {
        for (const change of changes) {
          await updateRegion(token, slug, { id: change.id, mapRegionKeys: change.after })
          saved.add(change.id)
        }
      },
      () =>
        changes
          .filter((change) => !saved.has(change.id))
          .forEach((change) => patchRegion(change.id, (r) => ({ ...r, mapRegionKeys: change.before }))),
    )
  }

  const handleDropRegion = async (targetRegionId: string) => {
    if (!token || !data || !draggedRegionId || draggedRegionId === targetRegionId) return
    const list = [...data.regions]
    const fromIdx = list.findIndex((r) => r.id === draggedRegionId)
    const toIdx = list.findIndex((r) => r.id === targetRegionId)
    if (fromIdx === -1 || toIdx === -1) return
    const [moved] = list.splice(fromIdx, 1)
    list.splice(toIdx, 0, moved)

    const previousIds = data.regions.map((r) => r.id)
    setData({ ...data, regions: list })
    setDraggedRegionId(null)
    await runEdit(
      () => reorderRegions(token, slug, list.map((r) => r.id)),
      () =>
        updateRegions((regions) =>
          [...regions].sort((a, b) => previousIds.indexOf(a.id) - previousIds.indexOf(b.id)),
        ),
    )
  }

  const handleCreateRegion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (creatingRegion || !token || !newRegionName.trim() || !data) return
    setCreatingRegion(true)
    await runEdit(async () => {
      const created = await createRegion(token, slug, {
        name: newRegionName.trim(),
        summary: newRegionSummary.trim() || undefined,
        color: newRegionColor,
      })
      updateRegions((regions) => [...regions, created])
      setNewRegionName('')
      setNewRegionSummary('')
      setPaintingRegionId(created.id)
    })
    setCreatingRegion(false)
  }

  const handleUpdateRegionColor = async (regionId: string, color: string) => {
    if (!token || !data) return
    const previous = data.regions.find((r) => r.id === regionId)?.color
    if (!previous) return
    patchRegion(regionId, (r) => ({ ...r, color }))
    await runEdit(
      () => updateRegion(token, slug, { id: regionId, color }),
      () => patchRegion(regionId, (r) => ({ ...r, color: previous })),
    )
  }

  const handleDeleteRegion = async (region: TripRegion) => {
    if (!token) return
    const question = `delete "${region.name.toLowerCase()}" and its ${region.spots.length} spots? this cannot be undone.`
    if (!window.confirm(question)) return
    await runEdit(async () => {
      await deleteRegion(token, slug, region.id)
      updateRegions((regions) => regions.filter((r) => r.id !== region.id))
      if (selectedRegion?.id === region.id) selectRegion(null)
      if (paintingRegionId === region.id) setPaintingRegionId(null)
    })
  }

  const handleFillSpotFromMaps = async (rawUrl: string) => {
    if (!token || !rawUrl.trim()) return
    setMapsFillLoading(true)
    setMapsFillError(null)
    try {
      const res = await importGoogleMapsUrl(token, rawUrl.trim())
      const first = res.spots[0]
      if (first) {
        if (first.name) setNewSpotName(first.name)
        setNewSpotUrl(first.url)
        if (first.lat !== null && first.lng !== null) {
          setNewSpotLat(first.lat)
          setNewSpotLng(first.lng)
        }
        if (first.note && !newSpotNote.trim()) {
          setNewSpotNote(first.note)
        }
      }
    } catch (err) {
      setMapsFillError(err instanceof Error ? err.message : 'failed to read google maps link')
    } finally {
      setMapsFillLoading(false)
    }
  }

  const handleFetchMapsList = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token || !mapsListUrl.trim() || !data) return
    setMapsListLoading(true)
    setMapsListError(null)
    try {
      const res = await importGoogleMapsUrl(token, mapsListUrl.trim())
      const fallbackRegionId = selectedRegion?.id ?? data.regions[0]?.id ?? ''
      setMapsListTitle(res.listTitle)
      setMapsListSpots(
        res.spots.map((s) => ({
          ...s,
          selected: true,
          regionId: selectedRegion?.id ?? findNearestRegionId(s.lat, s.lng, data.regions, fallbackRegionId),
        })),
      )
    } catch (err) {
      setMapsListError(err instanceof Error ? err.message : 'failed to fetch google maps list')
      setMapsListSpots([])
    } finally {
      setMapsListLoading(false)
    }
  }

  const handleImportMapsListSpots = async () => {
    if (!token || !data) return
    const selected = mapsListSpots.filter((s) => s.selected && s.name.trim() && s.regionId)
    if (selected.length === 0) return

    setMapsListImporting(true)
    setMapsListError(null)
    try {
      for (const item of selected) {
        const created = await createSpot(token, slug, {
          regionId: item.regionId,
          name: item.name.trim(),
          bucket: mapsListBucket,
          recommended: mapsListBucket === 'visited' ? mapsListRecommended : false,
          note: item.note ?? undefined,
          url: item.url,
          lat: item.lat,
          lng: item.lng,
        })
        updateRegionSpots(item.regionId, (spots) => [...spots, created])
        setMapsListSpots((prev) => prev.map((s) => (s === item ? { ...s, selected: false } : s)))
      }

      setMapsListUrl('')
      setMapsListTitle(null)
      setMapsListSpots([])
      setShowMapsListImport(false)
    } catch (err) {
      setMapsListError(err instanceof Error ? err.message : 'failed to import spots')
    } finally {
      setMapsListImporting(false)
    }
  }

  const handleCreateSpot = async (e: React.FormEvent, bucket: SpotBucket) => {
    e.preventDefault()
    if (creatingSpot || !token || !selectedRegion || !newSpotName.trim() || !data) return
    setCreatingSpot(true)
    await runEdit(async () => {
      const created = await createSpot(token, slug, {
        regionId: selectedRegion.id,
        name: newSpotName.trim(),
        bucket,
        recommended: bucket === 'visited' ? newSpotRecommended : false,
        category: newSpotCategory.trim() || undefined,
        note: newSpotNote.trim() || undefined,
        url: newSpotUrl.trim() || undefined,
        lat: newSpotLat,
        lng: newSpotLng,
      })

      updateRegionSpots(selectedRegion.id, (spots) => [...spots, created])
      setNewSpotMapsUrl('')
      setNewSpotName('')
      setNewSpotRecommended(false)
      setNewSpotCategory('')
      setNewSpotNote('')
      setNewSpotUrl('')
      setNewSpotLat(null)
      setNewSpotLng(null)
      setMapsFillError(null)
      setAddingBucket(null)
    })
    setCreatingSpot(false)
  }

  const handleDropSpotOnBucket = async (targetBucket: SpotBucket, beforeSpotId?: string) => {
    if (!token || !selectedRegion || !draggedSpot || !data) return

    if (beforeSpotId === draggedSpot.id) {
      setDraggedSpot(null)
      setDropBucket(null)
      return
    }

    const regionSpots = [...selectedRegion.spots]
    const movingIdx = regionSpots.findIndex((s) => s.id === draggedSpot.id)
    if (movingIdx === -1) return

    const [moving] = regionSpots.splice(movingIdx, 1)
    const updatedSpot: TripSpot = {
      ...moving,
      bucket: targetBucket,
      recommended: targetBucket === 'visited' ? moving.recommended : false,
    }

    if (beforeSpotId) {
      const targetIdx = regionSpots.findIndex((s) => s.id === beforeSpotId)
      if (targetIdx !== -1) regionSpots.splice(targetIdx, 0, updatedSpot)
      else regionSpots.push(updatedSpot)
    } else {
      regionSpots.push(updatedSpot)
    }

    const bucketCounts: Record<SpotBucket, number> = { visited: 0, saved: 0 }
    const normalized = regionSpots.map((s) => {
      const order = bucketCounts[s.bucket]++
      return { ...s, sortOrder: order }
    })

    const regionId = selectedRegion.id
    const previous = selectedRegion.spots
    updateRegionSpots(regionId, () => normalized)
    setDraggedSpot(null)
    setDropBucket(null)

    await runEdit(
      () =>
        reorderSpots(
          token,
          slug,
          normalized.map((s) => ({ id: s.id, bucket: s.bucket, sortOrder: s.sortOrder })),
        ),
      () => updateRegionSpots(regionId, (spots) => restoreSpotOrder(spots, previous)),
    )
  }

  const handleUpdateSpot = async (
    spotId: string,
    patch: {
      name?: string
      recommended?: boolean
      category?: string | null
      note?: string | null
      url?: string | null
      lat?: number | null
      lng?: number | null
    },
  ): Promise<boolean> => {
    const previous = selectedRegion?.spots.find((s) => s.id === spotId)
    if (!token || !previous) return false
    const undo = Object.fromEntries(
      (Object.keys(patch) as Array<keyof typeof patch>).map((key) => [key, previous[key]]),
    )
    updateSelectedSpot(spotId, (s) => ({ ...s, ...patch }))
    return runEdit(
      () => updateSpot(token, slug, { id: spotId, ...patch }),
      () => updateSelectedSpot(spotId, (s) => ({ ...s, ...undo })),
    )
  }

  const handleDeleteSpot = async (spotId: string) => {
    if (!token || !selectedRegion) return
    const regionId = selectedRegion.id
    const index = selectedRegion.spots.findIndex((s) => s.id === spotId)
    const removed = selectedRegion.spots[index]
    if (!removed) return
    updateRegionSpots(regionId, (spots) => spots.filter((s) => s.id !== spotId))
    await runEdit(
      () => deleteSpot(token, slug, spotId),
      () => updateRegionSpots(regionId, (spots) => insertAt(spots, index, removed)),
    )
  }

  const handleUploadImage = async (spotId: string, file: File, caption?: string) => {
    if (!token || !selectedRegion) return
    await runEdit(async () => {
      const uploaded = await uploadSpotImage(token, spotId, file, caption)
      updateSelectedSpot(spotId, (s) => ({ ...s, images: [...s.images, uploaded] }))
    })
  }

  const handleDeleteImage = async (spotId: string, imageId: string) => {
    const images = selectedRegion?.spots.find((s) => s.id === spotId)?.images ?? []
    const index = images.findIndex((img) => img.id === imageId)
    const removed = images[index]
    if (!token || !removed) return
    updateSelectedSpot(spotId, (s) => ({ ...s, images: s.images.filter((img) => img.id !== imageId) }))
    await runEdit(
      () => deleteSpotImage(token, imageId),
      () => updateSelectedSpot(spotId, (s) => ({ ...s, images: insertAt(s.images, index, removed) })),
    )
  }

  const handlePickCoords = async (lat: number, lng: number) => {
    if (!pickingSpotId) return
    const targetId = pickingSpotId
    setPickingSpotId(null)
    await handleUpdateSpot(targetId, { lat, lng })
  }

  const hasPinnedSpots = Boolean(
    selectedRegion?.spots.some((s) => s.lat !== null && s.lng !== null),
  )

  return (
    <div className="touch-manipulation">
      <PageHeader
        title={(data?.trip.title ?? slug ?? '').toLowerCase()}
        back={{ label: 'trips', to: paths.trips }}
        actions={isAuthenticated && (
            <>
              {editMode && data && data.regions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMapsListImport((v) => !v)}
                  className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                    showMapsListImport
                      ? 'border-content bg-content text-surface font-medium'
                      : 'border-border bg-surface-secondary text-content-secondary hover:text-content'
                  }`}
                >
                  {showMapsListImport ? 'close maps import' : '+ maps list'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = !editMode
                  setEditMode(next)
                  if (!next) {
                    setEditError(null)
                    setPaintingRegionId(null)
                    setPickingSpotId(null)
                    setShowMapsListImport(false)
                  }
                }}
                className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                  editMode
                    ? 'border-content bg-content text-surface font-medium'
                    : 'border-border bg-surface-secondary text-content-secondary hover:text-content'
                }`}
              >
                {editMode ? 'editing' : 'viewing'}
              </button>
              <button
                type="button"
                onClick={lock}
                className="rounded-full border border-border px-3 py-1 text-sm text-content-muted hover:text-content"
              >
                lock
              </button>
            </>
        )}
      >
        {data?.trip.subtitle}
      </PageHeader>

      {editMode && editError && (
        <p
          role="alert"
          className="sticky top-2 z-[1100] mb-4 rounded-xl border border-border bg-surface-secondary px-4 py-2.5 text-sm text-error"
        >
          {editError}
        </p>
      )}

      {selectedRegion && (
        <button type="button" onClick={() => selectRegion(null)} className="text-link mb-4 min-h-[44px]">
          all regions
        </button>
      )}

      {editMode && showMapsListImport && data && data.regions.length > 0 && (
        <div className="mb-6 rounded-2xl border border-border bg-surface-secondary/40 p-4 space-y-3 text-sm">
          <div>
            <h3 className="text-sm font-medium text-content">import from google maps list</h3>
            <p className="text-xs text-content-muted">
              paste a public shared google maps list link — spots auto-match to the nearest region by pin.
            </p>
          </div>

          <fieldset disabled={mapsListImporting} className="min-w-0 space-y-3">
            <form onSubmit={handleFetchMapsList} className="flex flex-wrap gap-2">
              <input
                type="url"
                value={mapsListUrl}
                onChange={(e) => setMapsListUrl(e.target.value)}
                placeholder="https://maps.app.goo.gl/… or google.com/maps/placelists/list/…"
                required
                className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-content outline-none focus:border-content-muted"
              />
              <button
                type="submit"
                disabled={mapsListLoading}
                className="rounded-lg bg-content px-3 py-1.5 font-medium text-surface hover:opacity-90 disabled:opacity-50"
              >
                {mapsListLoading ? 'fetching…' : 'fetch list'}
              </button>
            </form>

            {mapsListError && <p className="text-error">{mapsListError}</p>}

            {mapsListSpots.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 border-y border-border py-2">
                  <div className="flex flex-wrap items-center gap-3">
                    {mapsListTitle && (
                      <span className="font-medium text-content">{mapsListTitle}</span>
                    )}
                    <label className="inline-flex items-center gap-1.5 text-content-secondary">
                      <span>add to:</span>
                      <select
                        value={mapsListBucket}
                        onChange={(e) => setMapsListBucket(e.target.value as SpotBucket)}
                        className="rounded border border-border bg-surface px-2 py-0.5 text-content outline-none"
                      >
                        <option value="visited">visited</option>
                        <option value="saved">saved</option>
                      </select>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-content-secondary">
                      <span>all regions:</span>
                      <select
                        value=""
                        onChange={(e) => {
                          const targetId = e.target.value
                          if (!targetId) return
                          setMapsListSpots((prev) =>
                            prev.map((s) => ({ ...s, regionId: targetId })),
                          )
                        }}
                        className="rounded border border-border bg-surface px-2 py-0.5 text-content outline-none"
                      >
                        <option value="">auto / mixed</option>
                        {data.regions.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {mapsListBucket === 'visited' && (
                      <label className="inline-flex items-center gap-1.5 text-content-secondary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mapsListRecommended}
                          onChange={(e) => setMapsListRecommended(e.target.checked)}
                        />
                        <span>
                          <span aria-hidden="true" style={{ color: '#f59e0b' }}>★</span> recommend
                        </span>
                      </label>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const allSelected = mapsListSpots.every((s) => s.selected)
                      setMapsListSpots((prev) =>
                        prev.map((s) => ({ ...s, selected: !allSelected })),
                      )
                    }}
                    className="text-content-muted hover:text-content"
                  >
                    {mapsListSpots.every((s) => s.selected) ? 'unselect all' : 'select all'}
                  </button>
                </div>

                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                  {mapsListSpots.map((spot, idx) => (
                    <div
                      key={`${spot.name}-${idx}`}
                      className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-surface p-2"
                    >
                      <input
                        type="checkbox"
                        checked={spot.selected}
                        onChange={() =>
                          setMapsListSpots((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, selected: !item.selected } : item,
                            ),
                          )
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-content">{spot.name}</span>
                          {spot.lat !== null && spot.lng !== null && (
                            <span className="text-xs text-content-muted">
                              {spot.lat.toFixed(3)}, {spot.lng.toFixed(3)}
                            </span>
                          )}
                        </div>
                        {spot.note && (
                          <p className="text-xs text-content-secondary">{spot.note}</p>
                        )}
                      </div>
                      <select
                        value={spot.regionId}
                        onChange={(e) => {
                          const regionId = e.target.value
                          setMapsListSpots((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, regionId } : item)),
                          )
                        }}
                        className="rounded border border-border bg-surface-secondary px-2 py-1 text-xs text-content outline-none"
                      >
                        {data.regions.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMapsListSpots([])
                      setShowMapsListImport(false)
                    }}
                    className="px-2.5 py-1 text-content-muted hover:text-content"
                  >
                    cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      mapsListImporting ||
                      mapsListSpots.filter((s) => s.selected).length === 0
                    }
                    onClick={() => {
                      void handleImportMapsListSpots()
                    }}
                    className="rounded-lg bg-content px-3 py-1.5 font-medium text-surface hover:opacity-90 disabled:opacity-50"
                  >
                    {mapsListImporting
                      ? 'importing…'
                      : `import ${mapsListSpots.filter((s) => s.selected).length} spots`}
                  </button>
                </div>
              </div>
            )}
          </fieldset>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-content-muted">loading trip map…</p>
      ) : error || !data ? (
        <div className="rounded-2xl border border-border bg-surface-secondary/40 p-6 space-y-2">
          <p className="text-sm text-error">{error ?? 'trip not found'}</p>
          <p className="text-sm text-content-muted">
            apply d1 migrations (`0001_trips.sql` & `0002_seed_taiwan.sql`) to initialize this trip.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)] items-start">
          <div className="lg:sticky lg:top-6">
            <TaiwanRegionMap
              regions={data.regions}
              selectedRegionId={selectedRegion?.id ?? null}
              onSelectRegion={(id) => selectRegion(id === selectedRegion?.id ? null : id)}
              paintingRegionId={editMode ? paintingRegionId : null}
              onToggleMapCounty={handleToggleMapCounty}
            />
          </div>

          <div className="min-w-0">
            {selectedRegion ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border bg-surface-secondary/40 p-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: selectedRegion.color }}
                      />
                      <h2 className="text-lg font-medium text-content">{selectedRegion.name}</h2>
                    </div>
                    {selectedRegion.summary && (
                      <p className="text-sm text-content-secondary">{selectedRegion.summary}</p>
                    )}
                    <div className="flex flex-wrap gap-3 pt-1 text-sm text-content-muted">
                      {SPOT_BUCKETS.map((b) => {
                        const count = selectedRegion.spots.filter((s) => s.bucket === b).length
                        return (
                          <span key={b} className="inline-flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: BUCKET_META[b].accent }}
                            />
                            {count} {BUCKET_META[b].label}
                          </span>
                        )
                      })}
                      {(() => {
                        const recommendedCount = selectedRegion.spots.filter(
                          (s) => s.bucket === 'visited' && s.recommended,
                        ).length
                        return recommendedCount > 0 ? (
                          <span className="inline-flex items-center gap-1 text-content-secondary">
                            <span aria-hidden="true" style={{ color: '#f59e0b' }}>
                              ★
                            </span>
                            {recommendedCount} recommended
                          </span>
                        ) : null
                      })()}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {editMode && (
                      <button
                        type="button"
                        onClick={() => setShowPinMapInEdit((v) => !v)}
                        className="rounded-full border border-border bg-surface px-3 py-1 text-sm text-content-secondary hover:text-content"
                      >
                        {showPinMapInEdit || hasPinnedSpots ? 'hide pin map' : '+ pin map'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => selectRegion(null)}
                      className="rounded-full border border-border bg-surface px-3 py-1 text-sm text-content-secondary hover:text-content transition-colors"
                    >
                      ← all regions
                    </button>
                  </div>
                </div>

                {(hasPinnedSpots || Boolean(pickingSpotId) || (editMode && showPinMapInEdit)) && (
                  <RegionPinMap
                    centerLat={selectedRegion.centerLat ?? 23.6978}
                    centerLng={selectedRegion.centerLng ?? 120.9605}
                    spots={selectedRegion.spots}
                    activeSpotId={activeSpotId}
                    onSelectSpot={setActiveSpotId}
                    pickingCoords={Boolean(pickingSpotId)}
                    onPickCoords={handlePickCoords}
                  />
                )}

                {editMode && (
                  <p className="text-sm text-content-muted">
                    drag and drop spots within or between sections to organize them.
                  </p>
                )}

                <div className="space-y-4">
            {SPOT_BUCKETS.map((bucket) => {
              const meta = BUCKET_META[bucket]
              const bucketSpots = selectedRegion.spots.filter((s) => s.bucket === bucket)
              const isDropTarget = dropBucket === bucket

              return (
                <section
                  key={bucket}
                  onDragOver={(e) => {
                    if (!editMode || !draggedSpot) return
                    e.preventDefault()
                    setDropBucket(bucket)
                  }}
                  onDragLeave={() => {
                    if (dropBucket === bucket) setDropBucket(null)
                  }}
                  onDrop={(e) => {
                    if (!editMode || !draggedSpot) return
                    e.preventDefault()
                    void handleDropSpotOnBucket(bucket)
                  }}
                  className={`flex min-w-0 flex-col rounded-2xl border p-4 transition-colors ${
                    isDropTarget
                      ? 'border-content bg-surface-secondary/90'
                      : 'border-border bg-surface-secondary/35'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.accent }}
                        />
                        <h3 className="text-sm font-medium text-content">{meta.label}</h3>
                        <span className="text-sm text-content-muted">{bucketSpots.length}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-content-muted">{meta.hint}</p>
                    </div>

                    {editMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingBucket(addingBucket === bucket ? null : bucket)
                          setNewSpotRecommended(false)
                        }}
                        className="rounded-full border border-border bg-surface px-2.5 py-1 text-sm text-content-secondary hover:text-content"
                      >
                        + add
                      </button>
                    )}
                  </div>

                  {editMode && addingBucket === bucket && (
                    <form
                      onSubmit={(e) => handleCreateSpot(e, bucket)}
                      className="mb-3 space-y-2 rounded-xl border border-border bg-surface p-3 text-sm"
                    >
                      <div className="space-y-1">
                        <div className="flex gap-1.5">
                          <input
                            type="url"
                            value={newSpotMapsUrl}
                            onChange={(e) => setNewSpotMapsUrl(e.target.value)}
                            onPaste={(e) => {
                              const pasted = e.clipboardData.getData('text').trim()
                              if (/google\.com\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(pasted)) {
                                setNewSpotMapsUrl(pasted)
                                void handleFillSpotFromMaps(pasted)
                              }
                            }}
                            placeholder="paste google maps link to auto-fill…"
                            className="min-w-0 flex-1 rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-content outline-none focus:border-content-muted"
                          />
                          <button
                            type="button"
                            disabled={!newSpotMapsUrl.trim() || mapsFillLoading}
                            onClick={() => {
                              void handleFillSpotFromMaps(newSpotMapsUrl)
                            }}
                            className="rounded-lg border border-border px-2.5 py-1.5 text-content-secondary hover:text-content disabled:opacity-50"
                          >
                            {mapsFillLoading ? 'reading…' : 'fill'}
                          </button>
                        </div>
                        {mapsFillError && <p className="text-xs text-error">{mapsFillError}</p>}
                        {newSpotLat !== null && newSpotLng !== null && (
                          <p className="text-xs text-content-muted">
                            pin: {newSpotLat.toFixed(4)}, {newSpotLng.toFixed(4)}
                          </p>
                        )}
                      </div>
                      <input
                        type="text"
                        value={newSpotName}
                        onChange={(e) => setNewSpotName(e.target.value)}
                        placeholder="spot name"
                        className="w-full rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-base sm:text-sm text-content outline-none focus:border-content-muted"
                        required
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={newSpotCategory}
                          onChange={(e) => setNewSpotCategory(e.target.value)}
                          placeholder="category (food, cafe…)"
                          className="rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-content outline-none focus:border-content-muted"
                        />
                        <input
                          type="url"
                          value={newSpotUrl}
                          onChange={(e) => setNewSpotUrl(e.target.value)}
                          placeholder="link (optional)"
                          className="rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-content outline-none focus:border-content-muted"
                        />
                      </div>
                      <textarea
                        value={newSpotNote}
                        onChange={(e) => setNewSpotNote(e.target.value)}
                        placeholder="notes…"
                        rows={2}
                        className="w-full rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-content outline-none focus:border-content-muted"
                      />
                      {bucket === 'visited' && (
                        <label className="inline-flex items-center gap-2 text-sm text-content-secondary cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={newSpotRecommended}
                            onChange={(e) => setNewSpotRecommended(e.target.checked)}
                            className="rounded border-border"
                          />
                          <span>
                            <span aria-hidden="true" style={{ color: '#f59e0b' }}>
                              ★
                            </span>{' '}
                            recommend this spot
                          </span>
                        </label>
                      )}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setAddingBucket(null)}
                          className="px-2 py-1 text-content-muted hover:text-content"
                        >
                          cancel
                        </button>
                        <button
                          type="submit"
                          disabled={creatingSpot}
                          className="rounded-lg bg-content px-3 py-1 font-medium text-surface disabled:opacity-50"
                        >
                          {creatingSpot ? 'adding…' : 'add spot'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="flex-1 space-y-2.5">
                    {bucketSpots.length === 0 ? (
                      <p className="py-6 text-center text-sm text-content-muted">
                        {editMode ? 'drop a spot here or click + add' : 'nothing here yet'}
                      </p>
                    ) : (
                      bucketSpots.map((spot) => (
                        <div
                          key={spot.id}
                          onDragOver={(e) => {
                            if (!editMode || !draggedSpot) return
                            e.preventDefault()
                            e.stopPropagation()
                          }}
                          onDrop={(e) => {
                            if (!editMode || !draggedSpot) return
                            e.preventDefault()
                            e.stopPropagation()
                            void handleDropSpotOnBucket(bucket, spot.id)
                          }}
                        >
                          <SpotCard
                            spot={spot}
                            isActive={activeSpotId === spot.id}
                            editMode={editMode}
                            onSelect={() => setActiveSpotId(spot.id)}
                            onDragStart={() => setDraggedSpot({ id: spot.id, bucket })}
                            onDragEnd={() => {
                              setDraggedSpot(null)
                              setDropBucket(null)
                            }}
                            onUpdate={(patch) => handleUpdateSpot(spot.id, patch)}
                            onDelete={() => handleDeleteSpot(spot.id)}
                            onUploadImage={(file, caption) => handleUploadImage(spot.id, file, caption)}
                            onDeleteImage={(imgId) => handleDeleteImage(spot.id, imgId)}
                            onRequestPickCoords={() => {
                              setShowPinMapInEdit(true)
                              setPickingSpotId(spot.id)
                            }}
                            onPreviewImage={setLightboxImage}
                          />
                        </div>
                      ))
                    )}
                  </div>
                </section>
              )
            })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-content">
                regions ({data.regions.length})
              </h2>
              {editMode && (
                <span className="text-sm text-content-muted">drag regions to reorder</span>
              )}
            </div>

            <div className="space-y-2.5">
              {data.regions.map((region) => {
                const isPainting = paintingRegionId === region.id
                return (
                  <div
                    key={region.id}
                    draggable={editMode}
                    onDragStart={() => setDraggedRegionId(region.id)}
                    onDragOver={(e) => {
                      if (editMode && draggedRegionId) e.preventDefault()
                    }}
                    onDrop={() => {
                      if (editMode) void handleDropRegion(region.id)
                    }}
                    className={`rounded-2xl border bg-surface-secondary/40 p-4 transition-all ${
                      isPainting
                        ? 'border-content ring-2 ring-content/20'
                        : 'border-border hover:border-content-muted/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => selectRegion(region.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: region.color }}
                          />
                          <span className="text-base font-medium text-content hover:underline">
                            {region.name}
                          </span>
                          <span className="text-sm text-content-muted">
                            {region.spots.length} spots
                          </span>
                        </div>
                        {region.summary && (
                          <p className="mt-1 text-sm text-content-secondary">{region.summary}</p>
                        )}
                      </button>

                      {editMode && (
                        <div className="flex shrink-0 items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setPaintingRegionId(isPainting ? null : region.id)}
                            className={`rounded-lg border px-2 py-1 transition-colors ${
                              isPainting
                                ? 'border-content bg-content text-surface'
                                : 'border-border text-content-secondary hover:text-content'
                            }`}
                          >
                            {isPainting ? 'done painting' : 'paint map'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void handleDeleteRegion(region)
                            }}
                            className="rounded-lg border border-border px-2 py-1 text-error hover:bg-surface"
                          >
                            del
                          </button>
                        </div>
                      )}
                    </div>

                    {editMode && (
                      <div className="mt-3 flex items-center gap-1.5">
                        {REGION_PALETTE.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            aria-label={`set color ${swatch}`}
                            onClick={() => {
                              void handleUpdateRegionColor(region.id, swatch)
                            }}
                            className={`h-4 w-4 rounded-full transition-transform ${
                              region.color === swatch ? 'scale-125 ring-2 ring-content' : 'opacity-75 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {editMode && (
              <form
                onSubmit={handleCreateRegion}
                className="rounded-2xl border border-dashed border-border bg-surface-secondary/25 p-4 space-y-3"
              >
                <p className="text-sm font-medium text-content">+ add region</p>
                <input
                  type="text"
                  value={newRegionName}
                  onChange={(e) => setNewRegionName(e.target.value)}
                  placeholder="region name (e.g. jiufen & keelung)"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-sm text-content outline-none focus:border-content-muted"
                  required
                />
                <input
                  type="text"
                  value={newRegionSummary}
                  onChange={(e) => setNewRegionSummary(e.target.value)}
                  placeholder="short summary"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-sm text-content outline-none focus:border-content-muted"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {REGION_PALETTE.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={`pick color ${swatch}`}
                        onClick={() => setNewRegionColor(swatch)}
                        className={`h-4 w-4 rounded-full ${
                          newRegionColor === swatch ? 'scale-125 ring-2 ring-content' : 'opacity-75'
                        }`}
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={creatingRegion}
                    className="rounded-xl bg-content px-3.5 py-1.5 text-sm font-medium text-surface disabled:opacity-50"
                  >
                    {creatingRegion ? 'creating…' : 'create region'}
                  </button>
                </div>
              </form>
            )}
              </div>
            )}
          </div>
        </div>
      )}

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-content/75 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="max-h-[90vh] max-w-3xl space-y-2" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.caption ?? 'spot photo'}
              className="max-h-[82vh] w-auto rounded-xl object-contain shadow-xl"
            />
            {lightboxImage.caption && (
              <p className="text-center text-sm text-surface">{lightboxImage.caption}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
