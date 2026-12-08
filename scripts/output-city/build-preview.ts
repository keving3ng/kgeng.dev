/**
 * Output city local preview (SITE-36). Not part of the site build and never deployed.
 *
 *   node scripts/output-city/build-preview.ts            # writes output-city-preview.html
 *   open output-city-preview.html
 *
 * Real history it uses:
 * - kgeng.dev: this repo's full git history on HEAD, grouped into shipped changes.
 * - every other project: Bullpen's public feed (/api/bullpen-snapshot), which only knows each
 *   project's last ship. Those neighbourhoods are marked "partial" until Bullpen exports daily
 *   history (the first build ticket).
 *
 * The generated file holds private detail (commit text, authors), so it is gitignored: keep it
 * local. `output-city-public.json` beside it is exactly what a public city would be sent.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildingsFor,
  changesFromCommits,
  toPublicCity,
  type GitCommit,
  type ProjectHistory,
} from '../../src/lib/outputCity/history.ts'
import { PUBLIC_PROJECT_NAMES } from '../../src/lib/outputCity/publicNames.ts'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const SNAPSHOT_URL = 'https://kgeng.dev/api/bullpen-snapshot'
const THIS_PROJECT = 'kgeng-dev'

interface SnapshotProject {
  key: string
  label: string
  last_shipped_at: string | null
}

function gitCommits(): GitCommit[] {
  const log = execFileSync('git', ['log', '--first-parent', '--format=%H%x1f%cI%x1f%an%x1f%s%x1f%b%x1e', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  return log
    .split('\x1e')
    .map((record) => record.replace(/^\n/, ''))
    .filter(Boolean)
    .map((record) => {
      const [sha, date, author, subject, body] = record.split('\x1f')
      return { sha, date, author, subject, body: body ?? '' }
    })
}

async function snapshotProjects(): Promise<SnapshotProject[]> {
  try {
    const response = await fetch(SNAPSHOT_URL)
    const data = (await response.json()) as { snapshot: { projects: SnapshotProject[] } | null }
    return data.snapshot?.projects ?? []
  } catch (error) {
    console.warn(`could not read the bullpen feed (${String(error)}); only kgeng.dev will be in the city`)
    return []
  }
}

const feed = await snapshotProjects()
const projects: ProjectHistory[] = [
  { key: THIS_PROJECT, label: 'kgeng.dev', complete: true, changes: changesFromCommits(gitCommits()) },
  ...feed
    .filter((p) => p.key !== THIS_PROJECT)
    .map((p) => ({
      key: p.key,
      label: p.label.toLowerCase(),
      complete: false,
      changes: p.last_shipped_at
        ? [
            {
              id: 'last ship',
              ticket: null,
              shippedAt: p.last_shipped_at,
              kind: 'other' as const,
              street: 'main street',
              title: 'last ship from the bullpen feed (full history not exported yet)',
              why: '',
              who: [],
              commits: 0,
            },
          ]
        : [],
    })),
]

// Public names Kevin approved (2026-12-08). Projects added to Bullpen since stay unnamed until listed.
const proposedAllowlist = [...PUBLIC_PROJECT_NAMES]
const unapproved = projects.map((p) => p.key).filter((key) => !PUBLIC_PROJECT_NAMES.has(key))
if (unapproved.length) console.warn(`not on the approved public-name list (shown unnamed): ${unapproved.join(', ')}`)

const privateCity = {
  generatedAt: new Date().toISOString(),
  proposedAllowlist,
  projects: projects.map((p) => ({ key: p.key, label: p.label, complete: p.complete, buildings: buildingsFor(p.changes) })),
}

const template = readFileSync(join(here, 'preview.html'), 'utf8')
const json = JSON.stringify(privateCity).replace(/</g, '\\u003c')
writeFileSync(join(root, 'output-city-preview.html'), template.replace('/*CITY_DATA*/null', json))
writeFileSync(
  join(root, 'output-city-public.json'),
  `${JSON.stringify(toPublicCity(projects, new Set(proposedAllowlist)), null, 2)}\n`,
)

const changeCount = projects.reduce((sum, p) => sum + p.changes.length, 0)
console.log(`output city: ${projects.length} projects, ${changeCount} shipped changes`)
console.log('wrote output-city-preview.html (private, keep local) and output-city-public.json')
