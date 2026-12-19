import { describe, expect, it } from 'vitest'
import { ESLint } from 'eslint'
import { commentLines } from './noComments.mjs'

describe('no comments (SITE-88)', () => {
  const eslint = new ESLint()
  const commentErrors = async (code: string, filePath: string) => {
    const [result] = await eslint.lintText(code, { filePath })
    return result.messages.filter((m) => m.ruleId === 'keg/no-comment').length
  }

  it.each([
    ['src/a.ts', 'const a = 1 // why\n', 1],
    ['src/a.ts', '/** what */\nexport const a = 1\n', 1],
    ['src/a.tsx', 'export const A = () => <div>{/* note */}</div>\n', 1],
    ['src/a.test.ts', '// @vitest-environment jsdom\nexport const a = 1\n', 1],
    ['src/a.ts', '// eslint-disable-next-line no-console\nconsole.log(1)\n', 1],
    ['src/a.ts', "export const url = 'https://kgeng.dev/#a' + '/* not a comment */'\n", 0],
    ['scripts/a.mjs', '#!/usr/bin/env node\nexport const a = 1\n', 0],
  ])('eslint on %s: %j has %i comment error(s)', async (filePath, code, errors) => {
    expect(await commentErrors(code, filePath)).toBe(errors)
  })

  it.each([
    ['src/index.css', '.a {\n  /* why */\n  color: red;\n}\n', [2]],
    ['src/index.css', ".a {\n  content: '/* x */';\n}\n", []],
    ['index.html', '<body>\n<!-- why -->\n</body>\n', [2]],
    ['.github/workflows/ci.yml', 'on:\n  push: # why\n    branches: [main]\n', [2]],
    ['.github/workflows/ci.yml', "name: 'a # b'\nrun: echo ${{ github.sha }}\n", []],
    ['migrations/0001.sql', '-- why\nCREATE TABLE a (b TEXT);\n', [1]],
    ['migrations/0001.sql', "INSERT INTO a VALUES ('--');\n", []],
    ['wrangler.toml', 'name = "kgeng" # why\n', [1]],
    ['tsconfig.json', '{\n  /* why */\n  "include": ["src/**"]\n}\n', [2]],
    ['public/_headers', '# why\n/assets/*\n  Cache-Control: max-age=1\n', [1]],
    ['README.md', '<!-- docs are prose -->\n', []],
  ])('%s: %j has comments on lines %j', (path, text, lines) => {
    expect(commentLines(path, text)).toEqual(lines)
  })
})
