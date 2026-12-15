import { describe, expect, it } from 'vitest'
import { turnPage, type TurnDocument } from './pageTurn'

/** A document whose view transitions run their update when `finish` is called, like a browser a frame later. */
function fakeDocument({ supported = true, reducedMotion = false } = {}) {
  const pending: Array<() => void> = []
  const doc: TurnDocument = {
    documentElement: { dataset: {} },
    defaultView: { matchMedia: (query) => ({ matches: reducedMotion && query.includes('reduce') }) },
  }
  if (supported) {
    doc.startViewTransition = (update) => {
      let finish = (): void => {}
      const finished = new Promise<undefined>((resolve) => (finish = () => resolve(undefined)))
      pending.push(() => {
        update()
        finish()
      })
      return { finished, ready: Promise.resolve(undefined), skipTransition: () => {} }
    }
  }
  const finishAll = async (): Promise<void> => {
    pending.splice(0).forEach((run) => run())
    await Promise.resolve()
  }
  return { doc, finishAll, turning: () => 'pageTurn' in doc.documentElement.dataset }
}

describe('turnPage', () => {
  it.each([
    ['the browser has no view transitions', { supported: false }, '/work', '/writing'],
    ['the visitor asks for reduced motion', { reducedMotion: true }, '/work', '/writing'],
    ['the page stays the same (a new ?card=)', {}, '/bakery', '/bakery'],
    ['/world opens (SITE-55)', {}, '/work', '/world'],
  ])('changes the page at once when %s', (_, options, from, to) => {
    const { doc, turning } = fakeDocument(options)
    let page = from
    turnPage(() => (page = to), from, to, doc)
    expect(page).toBe(to)
    expect(turning()).toBe(false)
  })

  it('fades to another page, ending on the last of several quick clicks with nothing left mid-turn', async () => {
    const { doc, finishAll, turning } = fakeDocument()
    let page = '/work'
    for (const next of ['/writing', '/picks', '/about']) turnPage(() => (page = next), page, next, doc)
    expect(turning()).toBe(true)
    await finishAll()
    expect(page).toBe('/about')
    expect(turning()).toBe(false)
  })
})
