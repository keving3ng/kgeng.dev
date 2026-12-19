const HASH_LINE = { strings: false, hash: 'line-start' }
const HASH_ANYWHERE = { strings: true, hash: 'after-space' }

const KINDS = [
  [/\.css$/, { strings: true, block: true }],
  [/\.html$/, { html: true }],
  [/\.ya?ml$/, HASH_ANYWHERE],
  [/\.toml$/, HASH_ANYWHERE],
  [/\.sql$/, { strings: true, dashes: true, block: true }],
  [/(^|\/)tsconfig[^/]*\.json$/, { strings: true, slashes: true, block: true }],
  [/(^|\/)(\.gitignore|\.editorconfig|_headers|_redirects|\.nvmrc)$/, HASH_LINE],
]

export function commentKind(path) {
  return KINDS.find(([pattern]) => pattern.test(path))?.[1] ?? null
}

function withoutStrings(line) {
  return line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, (s) => ' '.repeat(s.length))
}

export function commentLines(path, text) {
  const kind = commentKind(path)
  if (!kind) return []
  const found = []
  text.split('\n').forEach((raw, i) => {
    if (i === 0 && raw.startsWith('#!')) return
    const line = kind.strings ? withoutStrings(raw) : raw
    const hit =
      (kind.block && /\/\*|\*\//.test(line)) ||
      (kind.html && /<!--/.test(line)) ||
      (kind.dashes && /--/.test(line)) ||
      (kind.slashes && /\/\//.test(line)) ||
      (kind.hash === 'line-start' && /^\s*#/.test(line)) ||
      (kind.hash === 'after-space' && /(^|\s)#/.test(line))
    if (hit) found.push(i + 1)
  })
  return found
}
