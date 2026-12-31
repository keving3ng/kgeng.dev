export const paths = {
  home: '/',
  about: '/about',
  cv: '/cv',
  work: '/work',
  mover: '/work/icloud-mover',
  writing: '/writing',
  picks: '/picks',
  recipes: '/picks/recipes',
  trips: '/trips',
  bullpen: '/bullpen',
  bakery: '/bakery',
  world: '/world',
  mail: '/mail',
  cms: '/cms',
  cmsPosts: '/cms/posts',
  cmsMail: '/cms/mail',
} as const

export const legacyTypePaths: Record<string, string> = {
  project: paths.work,
  post: paths.writing,
  bullpen: paths.bullpen,
}

export function postPath(slug: string): string {
  return `/post/${encodeURIComponent(slug)}`
}

export function tripPath(slug: string): string {
  return `/trips/${encodeURIComponent(slug)}`
}

export function projectPath(slug: string): string {
  return `/work/${encodeURIComponent(slug)}`
}

export function recipePath(id: string): string {
  return `/picks/recipes/${encodeURIComponent(id)}`
}
