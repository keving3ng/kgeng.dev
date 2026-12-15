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
// Not lazy: /world paints its header without waiting for one more chunk (SITE-55). The page is small;
// three.js and the engine load from inside it, on that route only.
import World from '../pages/World'
import { paths } from './paths'
import { routePatterns, type RoutePattern } from './routePatterns'

export interface AppRoute {
  path: string
  Component: ComponentType
}

/** One page per pattern; add the pattern to `routePatterns.ts` first, and TypeScript asks for its page here. */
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
  /** The tools were deleted. */
  '/tools/*': GoneHome,
}

/** Register client routes in `routePatterns.ts` and `pages`; `App.tsx` maps over this list. */
export const appRoutes: AppRoute[] = [
  ...routePatterns.map((path) => ({ path, Component: pages[path] })),
  /** Catch-all; must stay last. The server answers 404 for these paths too (`functions/[[path]].ts`). */
  { path: '*', Component: NotFound },
]
