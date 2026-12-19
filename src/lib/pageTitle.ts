export const DEFAULT_TAB_TITLE = '· kevin geng ·'

const TAB_TITLE_SUFFIX = ' · kevin geng'

export function tabTitle(pageTitle: string): string {
  const name = pageTitle.trim().toLowerCase()
  return name === '' ? DEFAULT_TAB_TITLE : `${name}${TAB_TITLE_SUFFIX}`
}
