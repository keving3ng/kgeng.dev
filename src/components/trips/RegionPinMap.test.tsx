import { render } from '@testing-library/react'
import { fireEvent } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'
import type { TripSpot } from '../../types/trip'
import RegionPinMap from './RegionPinMap'

const NAME = '<img src="x" alt="injected">'

const spot = {
  id: 'spot-1',
  name: NAME,
  lat: 25.03,
  lng: 121.56,
  bucket: 'visited',
  recommended: false,
} as TripSpot

describe('RegionPinMap', () => {
  it('shows a place name containing markup as text in the pin tooltip', () => {
    const { container } = render(
      <RegionPinMap centerLat={25.03} centerLng={121.56} spots={[spot]} activeSpotId={null} />,
    )
    const pin = container.querySelector('path.leaflet-interactive')
    expect(pin).not.toBeNull()
    fireEvent.mouseOver(pin as Element)
    const tooltip = container.querySelector('.leaflet-tooltip')
    expect(tooltip?.textContent).toContain(NAME)
    expect(tooltip?.querySelector('img')).toBeNull()
  })
})
