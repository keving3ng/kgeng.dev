/**
 * Canonical URL paths for the client app. Use these instead of string literals
 * so routes stay aligned with `routes.tsx` and React Router.
 */
export const paths = {
  home: '/',
  about: '/about',
  cv: '/cv',
  work: '/work',
  writing: '/writing',
  picks: '/picks',
  recipes: '/picks/recipes',
  trips: '/trips',
  bullpen: '/bullpen',
  /** The whole bakery, zoomed out from the window on the homepage. */
  bakery: '/bakery',
  world: '/world',
  mail: '/mail',
  cms: '/cms',
  cmsPosts: '/cms/posts',
  cmsMail: '/cms/mail',
} as const

/** Where the old terminal index filters (`/?type=...`) live now. */
export const legacyTypePaths: Record<string, string> = {
  project: paths.work,
  post: paths.writing,
  bullpen: paths.bullpen,
}

/** Permalink path for a blog post (matches `/post/:slug`). */
export function postPath(slug: string): string {
  return `/post/${encodeURIComponent(slug)}`
}

/** Permalink path for a trip (matches `/trips/:slug`). */
export function tripPath(slug: string): string {
  return `/trips/${encodeURIComponent(slug)}`
}

/** Permalink path for a project detail page (matches `/work/:slug`). */
export function projectPath(slug: string): string {
  return `/work/${encodeURIComponent(slug)}`
}

/** Permalink path for a recipe detail page (matches `/picks/recipes/:id`). */
export function recipePath(id: string): string {
  return `/picks/recipes/${encodeURIComponent(id)}`
}
