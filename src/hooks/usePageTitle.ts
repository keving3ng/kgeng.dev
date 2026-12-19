import { useEffect } from 'react'
import { DEFAULT_TAB_TITLE, tabTitle } from '../lib/pageTitle'

export function usePageTitle(pageTitle: string): void {
  useEffect(() => {
    document.title = tabTitle(pageTitle)
    return () => {
      document.title = DEFAULT_TAB_TITLE
    }
  }, [pageTitle])
}
