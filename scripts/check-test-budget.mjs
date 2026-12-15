// Cheap guard against test bloat (AGENTS.md §4 "Testing rules"). Runs before `vitest run`.
// Fails on focused/skipped tests, snapshot assertions, or test code over the line budget.
// Raising MAX_TEST_LINES is allowed, but do it on purpose and say why in the commit.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const MAX_TEST_LINES = 2135 // non-blank lines across all *.test.ts(x); 946 after the SITE-35 audit, raised for the mail room API tests (SITE-47), for the Bullpen mail pickup API auth and ack tests (SITE-48), for the mail room page send/error/closed tests (SITE-49), and for the CMS mail inbox auth, retention cleanup and plain-text rendering tests (SITE-50), and for the snapshot mail-count allowlist and office map envelope tests (SITE-51), and for the output world feed, layout and API tests, and for the homepage keep-up count regression test (SITE-58), and for the bakery card status wording (SITE-64), and for the bakery camera's straight-path test (SITE-65), and for the homepage companions pace test (SITE-57), and for the homepage window room label test (SITE-59), and for the bakery one-person-per-spot test (SITE-62), and for the shared lift tests (SITE-63), and for the CMS sync body and rate-limit cache failure regression tests (SITE-70), and for the browser tab title formatter (SITE-71), and for the sitemap builder tests (SITE-72), and for the RSS feed builder test (SITE-73), and for the post Open Graph meta tests (SITE-74), and for the reading time tests (SITE-75), and for the world project story tests (SITE-67), and for the page turn's instant and quick-click paths (SITE-78), and for the server 404 route matcher and post function tests and the sitemap and feed HEAD test (SITE-79)
const ROOTS = ['src', 'functions']
const TEST_FILE = /\.test\.tsx?$/
const BANNED = [
  [/\b(?:it|test|describe)\.only\b/, 'focused test (.only)'],
  [/\b(?:it|test|describe)\.(?:skip|todo)\b/, 'skipped test (.skip/.todo): delete it or fix it'],
  [/\btoMatch(?:Inline)?Snapshot\b/, 'snapshot assertion: assert the behaviour instead'],
]

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(path)
    else if (TEST_FILE.test(entry.name)) yield path
  }
}

const problems = []
let lines = 0
let files = 0
for (const file of ROOTS.flatMap((root) => [...walk(root)])) {
  files++
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (line.trim()) lines++
    for (const [pattern, why] of BANNED) if (pattern.test(line)) problems.push(`${file}:${i + 1}: ${why}`)
  })
}
if (lines > MAX_TEST_LINES) {
  problems.push(`test code is ${lines} non-blank lines, over the ${MAX_TEST_LINES} budget: cut or merge tests (see AGENTS.md), or raise the budget deliberately`)
}
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`test budget ok: ${files} files, ${lines}/${MAX_TEST_LINES} non-blank lines`)
