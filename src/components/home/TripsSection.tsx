import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { paths, tripPath } from '../../config/paths'
import { getTrips } from '../../services/trips'
import type { TripSummary } from '../../types/trip'

export default function TripsSection() {
  const [trips, setTrips] = useState<TripSummary[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    getTrips().then(setTrips).catch(() => setFailed(true))
  }, [])

  return (
    <>
      <p>maps of places i’ve been.</p>
      {failed && <p>the maps didn’t load. <Link to={paths.trips} className="text-link">try the trips page</Link>.</p>}
      <ul className="space-y-2">
        {trips.map(({ id, slug, title }) => (
          <li key={id}>
            <Link to={tripPath(slug)} className="font-display text-4xl text-heading underline decoration-4 underline-offset-4">
              {title.toLowerCase()}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
