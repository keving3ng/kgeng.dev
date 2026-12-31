import { lazy, useState, type ComponentType } from 'react'
import { matchRoutes } from 'react-router-dom'
import { paths } from './paths'
import { routePatterns, type RoutePattern } from './routePatterns'

export interface AppRoute {
  path: string
  Component: ComponentType
  load: () => Promise<unknown>
}

interface Page {
  Component: ComponentType
  load: () => Promise<unknown>
}

function lazyPage(importPage: () => Promise<{ default: ComponentType }>): Page {
  let loaded: ComponentType | null = null
  let loading: Promise<{ default: ComponentType }> | null = null
  const load = () => {
    loading ??= importPage().then(
      (module) => {
        loaded = module.default
        return module
      },
      (error: unknown) => {
        loading = null
        throw error
      },
    )
    return loading
  }
  const Waiting = lazy(load)
  function Component() {
    const [Ready] = useState(() => loaded)
    return Ready ? <Ready /> : <Waiting />
  }
  return { Component, load }
}

const pages: Record<RoutePattern, Page> = {
  [paths.home]: lazyPage(() => import('../pages/Home')),
  [paths.mover]: lazyPage(() => import('../pages/Mover')),
  '/work/:slug': lazyPage(() => import('../pages/ProjectDetail')),
  '/post/:slug': lazyPage(() => import('../pages/PostDetail')),
  [paths.cv]: lazyPage(() => import('../pages/CV')),
  [paths.about]: lazyPage(() => import('../pages/About')),
  [paths.work]: lazyPage(() => import('../pages/Work')),
  [paths.writing]: lazyPage(() => import('../pages/Writing')),
  [paths.picks]: lazyPage(() => import('../pages/Picks')),
  [paths.recipes]: lazyPage(() => import('../pages/Recipes')),
  '/picks/recipes/:id': lazyPage(() => import('../pages/RecipeDetail')),
  [paths.trips]: lazyPage(() => import('../pages/Trips')),
  '/trips/:slug': lazyPage(() => import('../pages/TripDetail')),
  [paths.bullpen]: lazyPage(() => import('../pages/Bullpen')),
  [paths.bakery]: lazyPage(() => import('../pages/BakeryPage')),
  [paths.world]: lazyPage(() => import('../pages/World')),
  [paths.mail]: lazyPage(() => import('../pages/Mail')),
  [paths.cms]: lazyPage(() => import('../pages/CmsLogin')),
  [paths.cmsPosts]: lazyPage(() => import('../pages/CmsPosts')),
  [paths.cmsMail]: lazyPage(() => import('../pages/CmsMail')),
  '/tools/*': lazyPage(() => import('../pages/GoneHome')),
}

export const appRoutes: AppRoute[] = [
  ...routePatterns.map((path) => ({ path, ...pages[path] })),
  { path: '*', ...lazyPage(() => import('../pages/NotFound')) },
]

export function loadRoute(pathname: string): Promise<unknown> {
  const matches = matchRoutes(appRoutes, pathname) ?? []
  const last = matches[matches.length - 1]
  return last ? last.route.load() : Promise.resolve()
}
