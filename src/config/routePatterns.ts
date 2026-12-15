import { paths } from './paths'

/**
 * Every client route pattern except the `*` catch-all, in React Router syntax. `routes.tsx` gives each
 * one a page, and the catch-all Pages Function (`functions/[[path]].ts`) answers 404 for any path that
 * matches none of them, so crawlers see unknown URLs as missing (SITE-79). Pure on purpose: the
 * Function imports it without pulling in any React page.
 */
export const routePatterns = [
  paths.home,
  '/work/:slug',
  '/post/:slug',
  paths.cv,
  paths.about,
  paths.work,
  paths.writing,
  paths.picks,
  paths.recipes,
  '/picks/recipes/:id',
  paths.trips,
  '/trips/:slug',
  paths.bullpen,
  paths.bakery,
  paths.world,
  paths.mail,
  paths.cms,
  paths.cmsPosts,
  paths.cmsMail,
  /** The tools were deleted; old links still land somewhere (GoneHome). */
  '/tools/*',
] as const

export type RoutePattern = (typeof routePatterns)[number]

function segments(path: string): string[] {
  return path.split('/').filter(Boolean)
}

function matches(pattern: string, pathname: string): boolean {
  const want = segments(pattern)
  const got = segments(pathname)
  if (want[want.length - 1] === '*') {
    const prefix = want.slice(0, -1)
    return got.length >= prefix.length && prefix.every((seg, i) => seg.toLowerCase() === got[i].toLowerCase())
  }
  if (want.length !== got.length) return false
  return want.every((seg, i) => seg.startsWith(':') || seg.toLowerCase() === got[i].toLowerCase())
}

/** Whether React Router would render a real page (not `NotFound`) for this pathname. */
export function isKnownRoute(pathname: string): boolean {
  return routePatterns.some((pattern) => matches(pattern, pathname))
}
