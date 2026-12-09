import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useTripAdmin } from '../hooks/useTripAdmin'
import { createTrip, getTrips } from '../services/trips'
import { paths, tripPath } from '../config/paths'
import { IN_PROGRESS_LABEL, tripsInProgress } from '../config/tripsInProgress'
import type { TripSummary } from '../types/trip'

export default function Trips() {
  const [trips, setTrips] = useState<TripSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [newSubtitle, setNewSubtitle] = useState('')
  const [creating, setCreating] = useState(false)

  const { token, isAuthenticated, editMode, setEditMode, lock } = useTripAdmin()

  const loadTrips = useCallback(() => {
    setLoading(true)
    getTrips()
      .then((data) => {
        setTrips(data)
        setError(null)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'failed to load trips'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadTrips()
  }, [loadTrips])

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token || !newTitle.trim()) return
    setCreating(true)
    try {
      await createTrip(token, {
        title: newTitle.trim(),
        subtitle: newSubtitle.trim() || undefined,
      })
      setNewTitle('')
      setNewSubtitle('')
      loadTrips()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'failed to create trip')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="trips"
        back={isAuthenticated ? { label: 'cms', to: paths.cms } : undefined}
        actions={isAuthenticated && (
            <>
              <Link
                to={paths.cmsPosts}
                className="rounded-full border border-border px-3 py-1 text-sm text-content-secondary hover:text-content transition-colors"
              >
                blog
              </Link>
              <button
                type="button"
                onClick={() => setEditMode(!editMode)}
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
        maps of places i’ve been.
      </PageHeader>

      {editMode && (
        <form
          onSubmit={handleCreateTrip}
          className="mb-8 rounded-2xl border border-border bg-surface-secondary/50 p-4 space-y-3"
        >
          <p className="text-sm font-medium text-content">add a trip</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="trip name (e.g. japan, taiwan)"
              className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-content outline-none focus:border-content-muted"
              required
            />
            <input
              type="text"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="short subtitle"
              className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-content outline-none focus:border-content-muted"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="rounded-xl bg-content px-4 py-1.5 text-sm font-medium text-surface hover:opacity-90 disabled:opacity-50"
          >
            {creating ? 'creating…' : '+ create trip'}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-content-muted">loading trips…</p>
      ) : error ? (
        <div className="rounded-2xl border border-border bg-surface-secondary/40 p-6 space-y-3">
          <p className="text-sm text-error">{error}</p>
        </div>
      ) : trips.length === 0 ? (
        <p className="text-sm text-content-muted">no trips yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {trips.map((trip) => (
            <Link
              key={trip.id}
              to={tripPath(trip.slug)}
              className="group rounded-2xl border border-border bg-surface-secondary/40 p-5 transition-all hover:border-content-muted/60 hover:bg-surface-secondary/80"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-3xl text-heading group-hover:underline">
                  {trip.title.toLowerCase()}
                </h2>
                <span className="text-sm text-content-muted">
                  {trip.regionCount} regions
                </span>
              </div>
              {trip.subtitle && (
                <p className="mt-2 text-sm text-content-secondary">{trip.subtitle}</p>
              )}
              {tripsInProgress.has(trip.slug) && <p className="mt-2 text-sm font-semibold text-content">{IN_PROGRESS_LABEL}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
