import { describe, expect, it } from 'vitest'
import { bakerOfProject } from './cast'

describe('bakerOfProject', () => {
  it.each([
    ['overpour', 'overpour'],
    ['keg-tool', 'keg'],
    ['kgeng-dev', 'temp'],
    ['something-new', 'temp'],
  ])('%s is looked after by %s', (slug, baker) => {
    expect(bakerOfProject(slug)).toBe(baker)
  })
})
