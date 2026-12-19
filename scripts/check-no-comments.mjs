import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { commentKind, commentLines } from './noComments.mjs'

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((path) => path && commentKind(path) && existsSync(path))

const problems = files.flatMap((path) =>
  commentLines(path, readFileSync(path, 'utf8')).map((line) => `${path}:${line}: comment`),
)
if (problems.length) {
  console.error(problems.join('\n'))
  console.error('Delete the comment. If it explains a choice, check the code is correct and fix it if not. A reason or a shortcut goes on the ticket.')
  process.exit(1)
}
console.log(`no comments: ${files.length} files checked`)
