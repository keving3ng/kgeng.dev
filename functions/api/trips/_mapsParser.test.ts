import { describe, it, expect } from 'vitest'
import {
  extractListIdFromUrl,
  isAllowedGoogleMapsUrl,
  isGoogleMapsListUrl,
  parseEntityListJson,
  parsePlaceFromGoogleMapsUrl,
} from './_mapsParser'

describe('google maps parser', () => {
  it('validates allowed Google Maps URLs and rejects non-Google hosts', () => {
    expect(isAllowedGoogleMapsUrl('https://maps.app.goo.gl/xyz123')).not.toBeNull()
    expect(isAllowedGoogleMapsUrl('https://www.google.com/maps/place/Din+Tai+Fung/@25.03,121.56,17z')).not.toBeNull()
    expect(isAllowedGoogleMapsUrl('https://evil.com/maps')).toBeNull()
    expect(isAllowedGoogleMapsUrl('http://localhost:8788/api')).toBeNull()
  })

  it('extracts place name and exact pin coordinates from place URL', () => {
    const url = new URL(
      'https://www.google.com/maps/place/Din+Tai+Fung/@25.0300,121.5600,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d25.033964!4d121.564468',
    )
    expect(parsePlaceFromGoogleMapsUrl(url)).toEqual({
      name: 'din tai fung',
      url: url.toString(),
      lat: 25.033964,
      lng: 121.564468,
      note: null,
    })
  })

  it('detects list URLs and extracts list IDs', () => {
    const url = new URL('https://www.google.com/maps/placelists/list/abcDEF123_xyz?hl=en')
    expect(isGoogleMapsListUrl(url)).toBe(true)
    expect(extractListIdFromUrl(url)).toBe('abcDEF123_xyz')
  })

  it('parses Google Maps entitylist JSON response', () => {
    const payload = `)]}'\n${JSON.stringify([
      [
        'list-id',
        null,
        null,
        null,
        'Taipei Eats',
        null,
        null,
        null,
        [
          [
            null,
            [null, null, null, null, 'Taipei, Taiwan', [null, null, 25.0339, 121.5645]],
            'Din Tai Fung',
            'Xiao long bao',
          ],
          [
            null,
            [null, null, null, null, 'Taipei, Taiwan', [null, null, 25.0512, 121.5204]],
            'Simple Kaffa',
            null,
          ],
        ],
      ],
    ])}`

    expect(parseEntityListJson(payload)).toEqual([
      {
        name: 'din tai fung',
        lat: 25.0339,
        lng: 121.5645,
        note: 'xiao long bao',
        url: 'https://www.google.com/maps/search/?api=1&query=Din%20Tai%20Fung%2025.0339%2C121.5645',
      },
      {
        name: 'simple kaffa',
        lat: 25.0512,
        lng: 121.5204,
        note: null,
        url: 'https://www.google.com/maps/search/?api=1&query=Simple%20Kaffa%2025.0512%2C121.5204',
      },
    ])
  })
})
