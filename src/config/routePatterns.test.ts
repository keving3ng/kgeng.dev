import { describe, expect, it } from 'vitest'
import { isKnownRoute, routePatterns } from './routePatterns'

const plain = routePatterns.filter((p) => !p.includes(':') && !p.includes('*'))
const known = ['/trips/tokyo-2025', '/picks/recipes/abc-123', '/post/hello', '/tools/old/thing', '/About/', '/writing/']
const unknown = ['/nope', '/trips/a/b', '/post', '/picks/recipes/1/x', '/workx', '/cms/other']

describe('isKnownRoute (SITE-79: unknown URLs must 404 on the server)', () => {
  it.each([...plain, ...known].map((p) => [p, true]).concat(unknown.map((p) => [p, false])))('%s → %s', (path, want) => {
    expect(isKnownRoute(path as string)).toBe(want)
  })
})
