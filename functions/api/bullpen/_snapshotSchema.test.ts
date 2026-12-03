import { describe, expect, it } from 'vitest'
import { parseBullpenSnapshot } from './_snapshotSchema'

const valid = {
  generatedAt: '2026-12-03T05:00:00.000Z',
  workers: [
    { id: 'leon', name: 'Leon', state: 'working', project: 'kgeng.dev' },
    { id: 'triage', name: 'Triage', state: 'idle' },
    { id: 'coord-site', name: 'Site coordinator', state: 'blocked' },
  ],
  today: { ticketsDone: 4, deploys: 2 },
}

function expectRejected(raw: unknown): void {
  const result = parseBullpenSnapshot(raw)
  expect(result.ok).toBe(false)
}

describe('parseBullpenSnapshot', () => {
  it('accepts a valid snapshot and returns only allowlisted fields', () => {
    const result = parseBullpenSnapshot(valid)
    expect(result).toEqual({ ok: true, snapshot: valid })
  })

  it('accepts an empty worker list', () => {
    expect(parseBullpenSnapshot({ ...valid, workers: [] }).ok).toBe(true)
  })

  it.each([
    ['top level', { ...valid, prompt: 'secret prompt' }],
    ['worker', { ...valid, workers: [{ ...valid.workers[0], ticketText: 'private ticket' }] }],
    ['worker repo path', { ...valid, workers: [{ ...valid.workers[1], repoPath: '/Users/kevin/code/x' }] }],
    ['today', { ...valid, today: { ...valid.today, secrets: 1 } }],
  ])('rejects an unknown field at the %s level so private data cannot leak', (_level, raw) => {
    expectRejected(raw)
  })

  it.each([
    ['non-object body', []],
    ['missing generatedAt', { workers: valid.workers, today: valid.today }],
    ['bad generatedAt', { ...valid, generatedAt: 'yesterday' }],
    ['workers not an array', { ...valid, workers: {} }],
    ['too many workers', { ...valid, workers: Array.from({ length: 51 }, (_, i) => ({ id: `w-${i}`, name: 'W', state: 'idle' })) }],
    ['duplicate worker ids', { ...valid, workers: [valid.workers[1], valid.workers[1]] }],
    ['unknown state', { ...valid, workers: [{ ...valid.workers[1], state: 'sleeping' }] }],
    ['bad worker id', { ...valid, workers: [{ ...valid.workers[1], id: 'Has Spaces' }] }],
    ['name with markup', { ...valid, workers: [{ ...valid.workers[1], name: '<img src=x onerror=alert(1)>' }] }],
    ['name with newline', { ...valid, workers: [{ ...valid.workers[1], name: 'a\nb' }] }],
    ['overlong name', { ...valid, workers: [{ ...valid.workers[1], name: 'x'.repeat(41) }] }],
    ['project path', { ...valid, workers: [{ ...valid.workers[1], project: '/Users/kevin/code/secret' }] }],
    ['null project', { ...valid, workers: [{ ...valid.workers[1], project: null }] }],
    ['negative count', { ...valid, today: { ticketsDone: -1, deploys: 0 } }],
    ['fractional count', { ...valid, today: { ticketsDone: 1.5, deploys: 0 } }],
    ['missing count', { ...valid, today: { ticketsDone: 1 } }],
  ])('rejects %s', (_label, raw) => {
    expectRejected(raw)
  })
})
