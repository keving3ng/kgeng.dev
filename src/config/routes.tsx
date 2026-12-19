import type { ComponentType } from 'react'
import Home from '../pages/Home'
import ProjectDetail from '../pages/ProjectDetail'
import PostDetail from '../pages/PostDetail'
import About from '../pages/About'
import CV from '../pages/CV'
import Work from '../pages/Work'
import Writing from '../pages/Writing'
import GoneHome from '../pages/GoneHome'
import Picks from '../pages/Picks'
import Recipes from '../pages/Recipes'
import RecipeDetail from '../pages/RecipeDetail'
import Trips from '../pages/Trips'
import TripDetail from '../pages/TripDetail'
import Bullpen from '../pages/Bullpen'
import BakeryPage from '../pages/BakeryPage'
import Mail from '../pages/Mail'
import CmsLogin from '../pages/CmsLogin'
import CmsPosts from '../pages/CmsPosts'
import CmsMail from '../pages/CmsMail'
import NotFound from '../pages/NotFound'
import World from '../pages/World'
import { paths } from './paths'
import { routePatterns, type RoutePattern } from './routePatterns'

export interface AppRoute {
  path: string
  Component: ComponentType
}

const pages: Record<RoutePattern, ComponentType> = {
  [paths.home]: Home,
  '/work/:slug': ProjectDetail,
  '/post/:slug': PostDetail,
  [paths.cv]: CV,
  [paths.about]: About,
  [paths.work]: Work,
  [paths.writing]: Writing,
  [paths.picks]: Picks,
  [paths.recipes]: Recipes,
  '/picks/recipes/:id': RecipeDetail,
  [paths.trips]: Trips,
  '/trips/:slug': TripDetail,
  [paths.bullpen]: Bullpen,
  [paths.bakery]: BakeryPage,
  [paths.world]: World,
  [paths.mail]: Mail,
  [paths.cms]: CmsLogin,
  [paths.cmsPosts]: CmsPosts,
  [paths.cmsMail]: CmsMail,
  '/tools/*': GoneHome,
}

export const appRoutes: AppRoute[] = [
  ...routePatterns.map((path) => ({ path, Component: pages[path] })),
  { path: '*', Component: NotFound },
]
