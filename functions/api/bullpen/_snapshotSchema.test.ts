import { describe, expect, it } from 'vitest'
import { parseBullpenSnapshot } from './_snapshotSchema'

const valid = {
  version: 1,
  generated_at: '2026-12-03T06:30:00Z',
  agents: [
    { id: 'leon', role: 'chief_of_staff', state: 'idle', project: null, since: '2026-12-03T06:00:00Z' },
    { id: 'tess', role: 'triage', state: 'working', project: null, since: '2026-12-03T06:10:00Z' },
    { id: 'coord-1', role: 'coordinator', state: 'working', project: 'vivisualizer', since: '2026-12-03T06:20:00.123Z' },
  ],
  projects: [
    { key: 'vivisualizer', label: 'Vivisualizer', ready: 8, running: true, last_shipped_at: '2026-12-03T04:04:29Z' },
    { key: 'kgeng-dev', label: 'kgeng.dev', ready: 0, running: false, last_shipped_at: null },
  ],
  totals: { shipped_24h: 1, runs_24h: 3, triaged_24h: 25 },
}

const agent = valid.agents[0]
const project = valid.projects[0]

describe('parseBullpenSnapshot (v1)', () => {
  it('accepts the agreed example unchanged', () => {
    expect(parseBullpenSnapshot(valid)).toEqual({ ok: true, snapshot: valid })
  })

  it('accepts empty agent and project lists', () => {
    expect(parseBullpenSnapshot({ ...valid, agents: [], projects: [] }).ok).toBe(true)
  })

  it('accepts the optional mail count (mail room envelopes)', () => {
    const raw = { ...valid, mail: { delivered_today: 3 } }
    expect(parseBullpenSnapshot(raw)).toEqual({ ok: true, snapshot: raw })
  })

  it.each([
    ['top level', { ...valid, prompt: 'secret prompt' }],
    ['agent', { ...valid, agents: [{ ...agent, ticket: 'SITE-1 fix login' }] }],
    ['project', { ...valid, projects: [{ ...project, repoPath: '/Users/kevin/code/x' }] }],
    ['totals', { ...valid, totals: { ...valid.totals, error: 'boom' } }],
    ['mail', { ...valid, mail: { delivered_today: 1, last_note: 'hi kevin, my address is…' } }],
  ])('rejects an unknown key at the %s level so private data cannot leak', (_level, raw) => {
    expect(parseBullpenSnapshot(raw).ok).toBe(false)
  })

  it.each([
    ['non-object body', []],
    ['wrong version', { ...valid, version: 2 }],
    ['missing version', { ...valid, version: undefined }],
    ['generated_at without Z', { ...valid, generated_at: '2026-12-03T06:30:00+00:00' }],
    ['too many agents', { ...valid, projects: [], agents: Array.from({ length: 13 }, (_, i) => ({ ...agent, id: `coord-${i}` })) }],
    ['too many projects', { ...valid, agents: [], projects: Array.from({ length: 21 }, (_, i) => ({ ...project, key: `p-${i}` })) }],
    ['agent id outside the allowlist', { ...valid, agents: [{ ...agent, id: 'kevin' }] }],
    ['coord id over two digits', { ...valid, agents: [{ ...agent, id: 'coord-100' }] }],
    ['duplicate agent ids', { ...valid, agents: [agent, agent] }],
    ['unknown role', { ...valid, agents: [{ ...agent, role: 'admin' }] }],
    ['unknown state', { ...valid, agents: [{ ...agent, state: 'sleeping' }] }],
    ['agent project not in projects', { ...valid, agents: [{ ...agent, project: 'private-thing' }] }],
    ['missing agent project key', { ...valid, agents: [{ id: 'leon', role: 'chief_of_staff', state: 'idle', since: agent.since }] }],
    ['bad since', { ...valid, agents: [{ ...agent, since: 'an hour ago' }] }],
    ['bad project key', { ...valid, agents: [], projects: [{ ...project, key: 'Has Spaces' }] }],
    ['duplicate project keys', { ...valid, agents: [], projects: [project, project] }],
    ['label with markup', { ...valid, agents: [], projects: [{ ...project, label: '<b>x</b>' }] }],
    ['empty label', { ...valid, agents: [], projects: [{ ...project, label: '' }] }],
    ['overlong label', { ...valid, agents: [], projects: [{ ...project, label: 'x'.repeat(41) }] }],
    ['ready over 999', { ...valid, agents: [], projects: [{ ...project, ready: 1000 }] }],
    ['non-boolean running', { ...valid, agents: [], projects: [{ ...project, running: 'yes' }] }],
    ['bad last_shipped_at', { ...valid, agents: [], projects: [{ ...project, last_shipped_at: 'today' }] }],
    ['negative total', { ...valid, totals: { ...valid.totals, runs_24h: -1 } }],
    ['total over 9999', { ...valid, totals: { ...valid.totals, triaged_24h: 10000 } }],
    ['fractional total', { ...valid, totals: { ...valid.totals, shipped_24h: 1.5 } }],
    ['missing total', { ...valid, totals: { shipped_24h: 1, runs_24h: 3 } }],
    ['mail count as text', { ...valid, mail: { delivered_today: '3' } }],
    ['mail count over 999', { ...valid, mail: { delivered_today: 1000 } }],
    ['mail without a count', { ...valid, mail: {} }],
  ])('rejects %s', (_label, raw) => {
    expect(parseBullpenSnapshot(raw).ok).toBe(false)
  })
})
