/** The tab title the homepage keeps, from index.html. */
export const DEFAULT_TAB_TITLE = '· kevin geng ·'

const TAB_TITLE_SUFFIX = ' · kevin geng'

/** What the browser tab says for a page: its own title, lowercase, then the site name. */
export function tabTitle(pageTitle: string): string {
  const name = pageTitle.trim().toLowerCase()
  return name === '' ? DEFAULT_TAB_TITLE : `${name}${TAB_TITLE_SUFFIX}`
}
