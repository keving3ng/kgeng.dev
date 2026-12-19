import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Router } from 'react-router-dom'
import { createBrowserHistory, type Action, type Location } from '@remix-run/router'
import { turnPage } from '../lib/pageTurn'

export default function PageTurnRouter({ children }: { children: ReactNode }) {
  const [history] = useState(() => createBrowserHistory({ v5Compat: true }))
  const [state, setState] = useState<{ action: Action; location: Location }>(() => ({ action: history.action, location: history.location }))
  const latest = useRef(state)

  useLayoutEffect(
    () =>
      history.listen((update) => {
        const from = latest.current.location.pathname
        latest.current = update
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
