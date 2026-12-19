import { escapeXml } from './_xml'

const SITE_NAME = 'kevin geng'

export function postTabTitle(title: string): string {
  return `${title.trim().toLowerCase()} · ${SITE_NAME}`
}

export function postMetaTags(title: string, url: string): string {
  const name = title.trim().toLowerCase()
  const tags = [
    ['og:title', name],
    ['og:type', 'article'],
    ['og:url', url],
    ['og:site_name', SITE_NAME],
  ]
  return tags.map(([property, content]) => `<meta property="${property}" content="${escapeXml(content)}" />`).join('')
}
