import { paths } from './paths'

export const routePatterns = [
  paths.home,
  paths.mover,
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

export function isKnownRoute(pathname: string): boolean {
  return routePatterns.some((pattern) => matches(pattern, pathname))
}
