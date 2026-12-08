/**
 * Writes src/config/shipLog.ts, the history behind the bakery replays.
 *
 *   npm run ship-log          # then commit the result
 *
 * Reads the git history of the repos beside this one (`REPOS_DIR`, default ~/code), grouped into
 * shipped changes by src/lib/outputCity/history.ts. Public: it holds a count per project per day and
 * nothing else, and only for approved names (src/lib/outputCity/publicNames.ts) that have a baker.
 * The Bullpen history export planned in docs/output-city.md should replace this script.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROJECT_BAKERS } from '../src/lib/bakery/cast.ts'
import { changesFromCommits, type GitCommit } from '../src/lib/outputCity/history.ts'
import { PUBLIC_PROJECT_NAMES } from '../src/lib/outputCity/publicNames.ts'

const REPOS_DIR = process.env.REPOS_DIR ?? join(homedir(), 'code')
const OUTPUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'config', 'shipLog.ts')
/** Repos whose folder is not their Bullpen project key. */
const FOLDERS: Partial<Record<string, string>> = { 'kgeng-dev': 'kgeng.dev' }
const HOME_TIMEZONE = 'America/Toronto'

const localDay = new Intl.DateTimeFormat('en-CA', { timeZone: HOME_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

const git = (folder: string, args: string[]): string => execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

function commitsIn(folder: string): GitCommit[] {
  const hasRemote = git(folder, ['branch', '-r', '--list', 'origin/main']).trim() !== ''
  return git(folder, ['log', '--first-parent', '--format=%H%x1f%cI%x1f%s%x1e', hasRemote ? 'origin/main' : 'HEAD'])
    .split('\x1e')
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [sha, date, subject] = record.split('\x1f')
      return { sha, date, subject, author: '', body: '' }
    })
}

function countsByDay(key: string): [day: string, key: string, count: number][] {
  const folder = join(REPOS_DIR, FOLDERS[key] ?? key)
  if (!existsSync(folder)) throw new Error(`no repo for ${key} at ${folder}`)
  const counts = new Map<string, number>()
  for (const { shippedAt } of changesFromCommits(commitsIn(folder))) {
    const day = localDay.format(new Date(shippedAt))
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  return [...counts].map(([day, count]) => [day, key, count])
}

const today = localDay.format(new Date())
const lastFullDay = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10)
const log = [...PUBLIC_PROJECT_NAMES]
  .filter((key) => PROJECT_BAKERS.has(key))
  .flatMap(countsByDay)
  .filter(([day]) => day <= lastFullDay)
  .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]))

writeFileSync(
  OUTPUT,
  `import type { ShipLogEntry } from '../lib/bakery/replay'

/** Made by \`npm run ship-log\`. Do not edit by hand. Counts per project per day, nothing else. */

/** The last full day in the log. */
export const SHIP_LOG_ENDS = '${lastFullDay}'

export const shipLog: ShipLogEntry[] = [
${log.map((entry) => `  ${JSON.stringify(entry).replaceAll('"', "'").replaceAll(',', ', ')},`).join('\n')}
]
`,
)
console.log(`${log.length} lines, ${log.reduce((sum, [, , count]) => sum + count, 0)} changes, ending ${lastFullDay}`)
