import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '../contexts/ThemeContext'
import type { SpotImage, TripDetailData, TripSpot } from '../types/trip'
import TripDetail from './TripDetail'

interface ApiCall {
  method: string
  path: string
  body: Record<string, unknown>
}

const REGION_COLOR = '#ef4444'
const OTHER_COLOR = '#0ea5e9'
const REFUSED = 'rate limit exceeded'

const photo: SpotImage = {
  id: 'img-1', spotId: 'spot-a', r2Key: 'trips/spot-a/img-1.png', url: '/api/trips/media/a', caption: 'photo of alpha', sortOrder: 0,
}

function makeSpot(id: string, name: string, sortOrder: number, images: SpotImage[] = []): TripSpot {
  return {
    id, regionId: 'reg-1', name, bucket: 'visited', recommended: false, category: null, note: null,
    url: null, lat: null, lng: null, sortOrder, images,
  }
}

function makeTrip(): TripDetailData {
  return {
    trip: {
      id: 'trip-1', slug: 'taiwan', title: 'taiwan', subtitle: null, country: 'taiwan',
      createdAt: '2026-12-01', updatedAt: '2026-12-01',
    },
    regions: [{
      id: 'reg-1', tripId: 'trip-1', slug: 'taipei', name: 'taipei', summary: null, color: REGION_COLOR,
      mapRegionKeys: [], centerLat: null, centerLng: null, sortOrder: 0,
      spots: [makeSpot('spot-a', 'alpha', 0, [photo]), makeSpot('spot-b', 'bravo', 1), makeSpot('spot-c', 'charlie', 2)],
    }],
  }
}

let calls: ApiCall[]
let respond: (call: ApiCall) => Response

let served: TripDetailData

function addHualien(): void {
  served.regions.push({
    id: 'reg-2', tripId: 'trip-1', slug: 'hualien', name: 'hualien', summary: null, color: OTHER_COLOR,
    mapRegionKeys: ['hualien-county'], centerLat: null, centerLng: null, sortOrder: 1, spots: [],
  })
}

const regionNames = () =>
  screen.getAllByRole('button', { name: /\d+ spots/ }).map((button) => button.querySelector('.text-base')?.textContent)

const regionCard = async (name: RegExp) => {
  const card = (await screen.findByRole('button', { name })).closest<HTMLElement>('[draggable]')
  if (!card) throw new Error('no region card')
  return card
}

function stubApi(): void {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (method === 'GET') return Response.json(served)
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {}
    const call = { method, path: url, body }
    calls.push(call)
    return respond(call)
  }))
}

function openTrip(search = ''): void {
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[`/trips/taiwan${search}`]}>
        <Routes><Route path="/trips/:slug" element={<TripDetail />} /></Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

function spotCard(name: string): HTMLElement {
  const card = screen.getByRole('heading', { name }).closest<HTMLElement>('[draggable]')
  if (!card) throw new Error(`no card for ${name}`)
  return card
}

const spotNames = () => screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)

async function settleRequests(count: number): Promise<void> {
  await waitFor(() => expect(calls).toHaveLength(count))
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
}

beforeEach(() => {
  window.sessionStorage.setItem('kgeng_trips_admin_token', 'admin')
  calls = []
  served = makeTrip()
  respond = () => Response.json({ ok: true })
  stubApi()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.sessionStorage.clear()
})

describe('maps list import', () => {
  it('shows and unticks the spots already saved when a later one is refused', async () => {
    const names = ['one', 'two', 'three', 'four', 'five']
    const imported = names.map((name) => ({ name, url: `https://www.google.com/maps/${name}`, lat: null, lng: null, note: null }))
    respond = (call) => {
      if (call.path.endsWith('/maps-import')) {
        return Response.json({ kind: 'list', listTitle: 'my list', sourceUrl: 'https://maps.app.goo.gl/x', spots: imported })
      }
      if (call.body.name === 'three') return Response.json({ error: REFUSED }, { status: 429 })
      const name = String(call.body.name)
      return Response.json({ ...makeSpot(`spot-${name}`, name, 0), bucket: 'saved' }, { status: 201 })
    }
    openTrip()
    fireEvent.click(await screen.findByRole('button', { name: '+ maps list' }))
    fireEvent.change(screen.getByPlaceholderText(/maps\.app\.goo\.gl/), { target: { value: 'https://maps.app.goo.gl/x' } })
    fireEvent.click(screen.getByRole('button', { name: 'fetch list' }))
    fireEvent.click(await screen.findByRole('button', { name: 'import 5 spots' }))
    await screen.findByText(REFUSED)

    expect(screen.getByRole('button', { name: /^taipei\s*\d+ spots/ })).toHaveTextContent('5 spots')
    expect(screen.getByRole('button', { name: 'import 3 spots' })).toBeInTheDocument()
  })
})

describe('maps list import in progress', () => {
  it('freezes the list so a spot changed mid-import is not left ticked and imported twice', async () => {
    const answers: Array<(response: Response) => void> = []
    const imported = [{ name: 'one', url: 'https://www.google.com/maps/one', lat: null, lng: null, note: null }]
    openTrip()
    fireEvent.click(await screen.findByRole('button', { name: '+ maps list' }))
    fireEvent.change(screen.getByPlaceholderText(/maps\.app\.goo\.gl/), { target: { value: 'https://maps.app.goo.gl/x' } })
    respond = () => Response.json({ kind: 'list', listTitle: 'my list', sourceUrl: 'https://maps.app.goo.gl/x', spots: imported })
    fireEvent.click(screen.getByRole('button', { name: 'fetch list' }))
    const importButton = await screen.findByRole('button', { name: 'import 1 spots' })
    expect(screen.getByRole('checkbox')).toBeEnabled()
    vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => { answers.push(resolve) }))
    fireEvent.click(importButton)

    expect(screen.getByRole('checkbox')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'fetch list' })).toBeDisabled()
    await act(async () => { answers[0](Response.json({ error: REFUSED }, { status: 429 })) })
    expect(await screen.findByText(REFUSED)).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).toBeEnabled()
  })
})

describe('region delete', () => {
  it('sends nothing when the confirmation is declined', async () => {
    vi.stubGlobal('confirm', () => false)
    openTrip()
    fireEvent.click(await screen.findByRole('button', { name: 'del' }))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
    expect(calls).toEqual([])
    expect(screen.getByRole('button', { name: /^taipei\s*\d+ spots/ })).toBeInTheDocument()
  })
})

describe('an edit the server refuses', () => {
  beforeEach(() => {
    respond = () => Response.json({ error: REFUSED }, { status: 429 })
  })

  interface RefusedEdit {
    edit: string
    search: string
    prepare?: () => void
    attempt: () => Promise<void>
    unchanged: () => void
  }

  const openSpots = () => screen.findByRole('heading', { name: 'bravo' })
  const taipeiDot = () => screen.getByRole('button', { name: /^taipei\s*\d+ spots/ }).querySelector('span[style]')

  it.each<RefusedEdit>([
    {
      edit: 'spot delete',
      search: '?region=taipei',
      attempt: async () => {
        await openSpots()
        fireEvent.click(within(spotCard('bravo')).getByRole('button', { name: 'del' }))
      },
      unchanged: () => expect(spotNames()).toEqual(['alpha', 'bravo', 'charlie']),
    },
    {
      edit: 'photo delete',
      search: '?region=taipei',
      attempt: async () => { fireEvent.click(await screen.findByRole('button', { name: 'delete photo' })) },
      unchanged: () => expect(screen.getByAltText('photo of alpha')).toBeInTheDocument(),
    },
    {
      edit: 'photo upload',
      search: '?region=taipei',
      attempt: async () => {
        await openSpots()
        const input = spotCard('bravo').querySelector('input[type="file"]')
        if (!input) throw new Error('no file input')
        fireEvent.change(input, { target: { files: [new File(['x'], 'x.png', { type: 'image/png' })] } })
      },
      unchanged: () => expect(within(spotCard('bravo')).queryByRole('img')).not.toBeInTheDocument(),
    },
    {
      edit: 'spot rename, keeping the typed name in the open form',
      search: '?region=taipei',
      attempt: async () => {
        await openSpots()
        fireEvent.click(within(spotCard('bravo')).getByRole('button', { name: 'edit' }))
        fireEvent.change(screen.getByPlaceholderText('spot name'), { target: { value: 'renamed' } })
        fireEvent.click(screen.getByRole('button', { name: 'save' }))
      },
      unchanged: () => {
        expect(screen.getByPlaceholderText('spot name')).toHaveValue('renamed')
        fireEvent.click(screen.getByRole('button', { name: 'cancel' }))
        expect(spotNames()).toEqual(['alpha', 'bravo', 'charlie'])
      },
    },
    {
      edit: 'new spot, keeping the form open',
      search: '?region=taipei',
      attempt: async () => {
        await openSpots()
        fireEvent.click(screen.getAllByRole('button', { name: '+ add' })[0])
        fireEvent.change(screen.getByPlaceholderText('spot name'), { target: { value: 'delta' } })
        fireEvent.click(screen.getByRole('button', { name: 'add spot' }))
      },
      unchanged: () => {
        expect(screen.getByPlaceholderText('spot name')).toHaveValue('delta')
        expect(spotNames()).toEqual(['alpha', 'bravo', 'charlie'])
      },
    },
    {
      edit: 'spot drag',
      search: '?region=taipei',
      attempt: async () => {
        await openSpots()
        fireEvent.dragStart(spotCard('charlie'))
        fireEvent.drop(spotCard('alpha'))
      },
      unchanged: () => expect(spotNames()).toEqual(['alpha', 'bravo', 'charlie']),
    },
    {
      edit: 'region colour',
      search: '',
      attempt: async () => {
        const card = await regionCard(/^taipei\s*\d+ spots/)
        fireEvent.click(within(card).getByRole('button', { name: `set color ${OTHER_COLOR}` }))
      },
      unchanged: () => expect(taipeiDot()).toHaveStyle({ backgroundColor: REGION_COLOR }),
    },
    {
      edit: 'region drag',
      search: '',
      prepare: addHualien,
      attempt: async () => {
        fireEvent.dragStart(await regionCard(/^hualien\s*\d+ spots/))
        fireEvent.drop(await regionCard(/^taipei\s*\d+ spots/))
      },
      unchanged: () => expect(regionNames()).toEqual(['taipei', 'hualien']),
    },
    {
      edit: 'region delete',
      search: '',
      attempt: async () => {
        vi.stubGlobal('confirm', () => true)
        fireEvent.click(await screen.findByRole('button', { name: 'del' }))
      },
      unchanged: () => expect(regionNames()).toEqual(['taipei']),
    },
    {
      edit: 'new region',
      search: '',
      attempt: async () => {
        fireEvent.change(await screen.findByPlaceholderText(/region name/), { target: { value: 'tainan' } })
        fireEvent.click(screen.getByRole('button', { name: 'create region' }))
      },
      unchanged: () => expect(regionNames()).toEqual(['taipei']),
    },
    {
      edit: 'map paint',
      search: '',
      attempt: async () => {
        const card = await regionCard(/^taipei\s*\d+ spots/)
        fireEvent.click(within(card).getByRole('button', { name: 'paint map' }))
        fireEvent.click(screen.getByLabelText('yilan county'))
      },
      unchanged: () => expect(screen.getByLabelText('yilan county')).toBeInTheDocument(),
    },
  ])('undoes a refused $edit and says why', async ({ search, prepare, attempt, unchanged }) => {
    prepare?.()
    openTrip(search)
    await attempt()
    await settleRequests(1)
    expect(screen.getByRole('alert')).toHaveTextContent(REFUSED)
    unchanged()
  })

  it('takes the reason off the page when the trip is locked', async () => {
    openTrip('?region=taipei')
    await openSpots()
    fireEvent.click(within(spotCard('bravo')).getByRole('button', { name: 'del' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(REFUSED)
    fireEvent.click(screen.getByRole('button', { name: 'lock' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the county as unowned when its removal saved but the new owner was refused', async () => {
    addHualien()
    respond = (call) => (call.body.id === 'reg-2' ? Response.json({ ok: true }) : Response.json({ error: REFUSED }, { status: 429 }))
    openTrip()
    const card = await regionCard(/^taipei\s*\d+ spots/)
    fireEvent.click(within(card).getByRole('button', { name: 'paint map' }))
    fireEvent.click(screen.getByLabelText('hualien county (hualien)'))
    await settleRequests(2)
    expect(screen.getByLabelText('hualien county')).toBeInTheDocument()
  })
})

describe('SITE-100: a create form submitted again while the server is still answering', () => {
  interface CreateForm {
    form: string
    search: string
    open: () => Promise<void>
    field: RegExp
    submit: string
    busy: string
    created: () => unknown
    listed: () => Array<string | null | undefined>
    after: string[]
  }

  it.each<CreateForm>([
    {
      form: 'add spot',
      search: '?region=taipei',
      open: async () => { fireEvent.click((await screen.findAllByRole('button', { name: '+ add' }))[0]) },
      field: /^spot name$/,
      submit: 'add spot',
      busy: 'adding…',
      created: () => makeSpot('spot-new', 'delta', 3),
      listed: spotNames,
      after: ['alpha', 'bravo', 'charlie', 'delta'],
    },
    {
      form: 'create region',
      search: '',
      open: async () => { await screen.findByPlaceholderText(/region name/) },
      field: /region name/,
      submit: 'create region',
      busy: 'creating…',
      created: () => ({ ...makeTrip().regions[0], id: 'reg-new', slug: 'delta', name: 'delta', spots: [] }),
      listed: regionNames,
      after: ['taipei', 'delta'],
    },
  ])('$form saves once, and can be sent again after a failure', async ({ search, open, field, submit, busy, created, listed, after }) => {
    const answers: Array<(response: Response) => void> = []
    openTrip(search)
    await open()
    vi.stubGlobal('fetch', () => new Promise<Response>((resolve) => { answers.push(resolve) }))
    fireEvent.change(screen.getByPlaceholderText(field), { target: { value: 'delta' } })
    const button = screen.getByRole('button', { name: submit })
    const form = button.closest('form')
    if (!form) throw new Error('no form')
    fireEvent.submit(form)
    fireEvent.submit(form)

    expect(answers).toHaveLength(1)
    expect(button).toBeDisabled()
    expect(button).toHaveTextContent(busy)

    await act(async () => { answers[0](Response.json({ error: REFUSED }, { status: 429 })) })
    expect(await screen.findByRole('alert')).toHaveTextContent(REFUSED)
    expect(screen.getByPlaceholderText(field)).toHaveValue('delta')
    fireEvent.click(screen.getByRole('button', { name: submit }))
    expect(answers).toHaveLength(2)
    await act(async () => { answers[1](Response.json(created(), { status: 201 })) })
    await waitFor(() => expect(listed()).toEqual(after))
  })
})

describe('spot drag', () => {
  it('keeps the order when a spot is dropped on itself', async () => {
    openTrip('?region=taipei')
    await screen.findByRole('heading', { name: 'alpha' })
    fireEvent.dragStart(spotCard('alpha'))
    fireEvent.drop(spotCard('alpha'))
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
    expect(spotNames()).toEqual(['alpha', 'bravo', 'charlie'])
  })
})
