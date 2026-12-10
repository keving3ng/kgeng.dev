import { useEffect } from 'react'
import { DEFAULT_TAB_TITLE, tabTitle } from '../lib/pageTitle'

/** Sets the browser tab title while the page is shown, and puts the site default back when it goes away. */
export function usePageTitle(pageTitle: string): void {
  useEffect(() => {
    document.title = tabTitle(pageTitle)
    return () => {
      document.title = DEFAULT_TAB_TITLE
    }
  }, [pageTitle])
}
