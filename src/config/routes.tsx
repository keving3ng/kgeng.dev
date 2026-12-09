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

export interface AppRoute {
  path: string
  Component: ComponentType
}

/** Register client routes here; `App.tsx` maps over this list. */
export const appRoutes: AppRoute[] = [
  { path: paths.home, Component: Home },
  { path: '/work/:slug', Component: ProjectDetail },
  { path: '/post/:slug', Component: PostDetail },
  { path: paths.cv, Component: CV },
  { path: paths.about, Component: About },
  { path: paths.work, Component: Work },
  { path: paths.writing, Component: Writing },
  { path: paths.picks, Component: Picks },
  { path: paths.recipes, Component: Recipes },
  { path: '/picks/recipes/:id', Component: RecipeDetail },
  { path: paths.trips, Component: Trips },
  { path: '/trips/:slug', Component: TripDetail },
  { path: paths.bullpen, Component: Bullpen },
  { path: paths.bakery, Component: BakeryPage },
  { path: paths.world, Component: World },
  { path: paths.mail, Component: Mail },
  { path: paths.cms, Component: CmsLogin },
  { path: paths.cmsPosts, Component: CmsPosts },
  { path: paths.cmsMail, Component: CmsMail },
  /** The tools were deleted. */
  { path: '/tools/*', Component: GoneHome },
  /** Catch-all; must stay last. */
  { path: '*', Component: NotFound },
]
