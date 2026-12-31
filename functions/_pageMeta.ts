import { paths } from '../src/config/paths'
import { DEFAULT_TAB_TITLE, tabTitle } from '../src/lib/pageTitle'
import { escapeXml } from './_xml'

export const SITE_ORIGIN = 'https://kgeng.dev'
const SITE_NAME = 'kevin geng'
export const SITE_DESCRIPTION = 'kevin geng, a software engineer in toronto. at home i’m building a software factory of ai agents, drawn here as a bakery.'

export interface PageMeta {
  title: string
  description: string
  type: 'website' | 'article'
}

const DEFAULT_META: PageMeta = { title: '', description: SITE_DESCRIPTION, type: 'website' }

const page = (title: string, description: string): PageMeta => ({ title, description, type: 'website' })

export const TOP_LEVEL_META: Record<string, PageMeta> = {
  [paths.home]: DEFAULT_META,
  [paths.about]: page('what i do for work', 'what i do for work: i’m a software engineer at faire, in toronto.'),
  [paths.cv]: page('cv', 'my cv: where i’ve worked, what i’ve built and what i studied.'),
  [paths.work]: page('projects', 'things i’ve built outside work. each one has an agent looking after it in the bakery.'),
  [paths.imm]: page('imm', 'icloud media mover: a mac app that moves big photos and videos off your mac and icloud, onto a drive you own.'),
  [paths.writing]: page('writing', 'things i’ve written.'),
  [paths.picks]: page('things i like', 'things i like, and recipes too.'),
  [paths.recipes]: page('recipes', 'recipes i like to cook.'),
  [paths.trips]: page('trips', 'places i’ve been, with maps and photos.'),
  [paths.bullpen]: page('bullpen', 'the office my ai agents work in. leon is the chief of staff. leon runs the desks.'),
  [paths.bakery]: page('bakery', 'my software factory, drawn as a bakery. every baker is an ai agent that looks after one project.'),
  [paths.world]: page('world', 'a 3d map of everything my agents have shipped, one tile each.'),
  [paths.mail]: page('mail room', 'write me a private note and drop it in the slot.'),
}

export function canonicalPath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

export function metaForPath(pathname: string): PageMeta {
  const path = canonicalPath(pathname).toLowerCase()
  return TOP_LEVEL_META[path] ?? DEFAULT_META
}

const OLD_TAGS = /\s*<(?:meta\s+(?:property="og:[^"]*"|name="(?:twitter:[^"]*|description)")|link\s+rel="canonical")[^>]*>/g

export function withPageMeta(html: string, meta: PageMeta, path: string): string {
  const url = SITE_ORIGIN + canonicalPath(path)
  const ogTitle = meta.title.trim() === '' ? SITE_NAME : tabTitle(meta.title)
  const attr = (value: string) => escapeXml(value)
  const tags = [
    `<meta name="description" content="${attr(meta.description)}" />`,
    `<link rel="canonical" href="${attr(url)}" />`,
    ...[
      ['og:title', ogTitle],
      ['og:description', meta.description],
      ['og:type', meta.type],
      ['og:url', url],
      ['og:site_name', SITE_NAME],
    ].map(([property, content]) => `<meta property="${property}" content="${attr(content)}" />`),
    `<meta name="twitter:card" content="summary" />`,
  ]
  const title = meta.title.trim() === '' ? DEFAULT_TAB_TITLE : tabTitle(meta.title)
  return html
    .replace(OLD_TAGS, '')
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeXml(title)}</title>`)
    .replace('</head>', `${tags.join('')}</head>`)
}

export async function rewriteShell(shell: Response, meta: PageMeta, path: string): Promise<Response> {
  const headers = new Headers(shell.headers)
  headers.delete('Content-Length')
  const html = withPageMeta(await shell.text(), meta, path)
  return new Response(html, { status: shell.status, statusText: shell.statusText, headers })
}
