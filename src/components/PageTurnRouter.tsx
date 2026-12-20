import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Router } from 'react-router-dom'
import { createBrowserHistory, type Action, type Location } from '@remix-run/router'
import { turnPage } from '../lib/pageTurn'
import { loadRoute } from '../config/routes'

type Update = { action: Action; location: Location }

export default function PageTurnRouter({ children }: { children: ReactNode }) {
  const [history] = useState(() => createBrowserHistory({ v5Compat: true }))
  const [state, setState] = useState<Update>(() => ({ action: history.action, location: history.location }))
  const shown = useRef(state)
  const wanted = useRef(state)

  useLayoutEffect(
    () =>
      history.listen((update) => {
        wanted.current = update
        const turn = () => {
          if (wanted.current !== update) return
          const from = shown.current.location.pathname
          shown.current = update
          turnPage(() => flushSync(() => setState(update)), from, update.location.pathname)
        }
        loadRoute(update.location.pathname).then(turn, turn)
      }),
    [history],
  )

  return (
    <Router navigator={history} location={state.location} navigationType={state.action}>
      {children}
    </Router>
  )
}
