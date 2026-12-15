import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Router } from 'react-router-dom'
import { createBrowserHistory, type Action, type Location } from '@remix-run/router'
import { turnPage } from '../lib/pageTurn'

/**
 * `BrowserRouter`, but each move to another page is a page turn (src/lib/pageTurn.ts). React Router 6 only
 * does view transitions with data routers, so this listens to the history itself, like `BrowserRouter` does.
 */
export default function PageTurnRouter({ children }: { children: ReactNode }) {
  const [history] = useState(() => createBrowserHistory({ v5Compat: true }))
  const [state, setState] = useState<{ action: Action; location: Location }>(() => ({ action: history.action, location: history.location }))
  const latest = useRef(state)

  useLayoutEffect(
    () =>
      history.listen((update) => {
        const from = latest.current.location.pathname
        latest.current = update
        // Every turn shows the newest location, so skipped turns that finish late cannot go back to an old page.
        turnPage(() => flushSync(() => setState(latest.current)), from, update.location.pathname)
      }),
    [history],
  )

  return (
    <Router navigator={history} location={state.location} navigationType={state.action}>
      {children}
    </Router>
  )
}
