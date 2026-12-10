/** Public pages with a fixed address. Keep in step with src/config/paths.ts; /cms and the mail room are left out on purpose. */
export const STATIC_SITEMAP_PATHS = ['/', '/about', '/work', '/writing', '/picks', '/picks/recipes', '/trips', '/bullpen', '/bakery', '/world']

export interface SitemapPost {
  slug: string
  date: string | null
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

function urlEntry(origin: string, path: string, lastModified: string | null): string {
  const lastmod = lastModified ? `<lastmod>${escapeXml(lastModified)}</lastmod>` : ''
  return `<url><loc>${escapeXml(origin + path)}</loc>${lastmod}</url>`
}

/** The sitemap.xml body: the fixed public pages, then one entry per published post. */
export function buildSitemap(origin: string, posts: SitemapPost[]): string {
  const pages = STATIC_SITEMAP_PATHS.map((path) => urlEntry(origin, path, null))
  const postEntries = posts.map(({ slug, date }) => urlEntry(origin, `/post/${encodeURIComponent(slug)}`, date))
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...pages, ...postEntries].join('')}</urlset>\n`
}
