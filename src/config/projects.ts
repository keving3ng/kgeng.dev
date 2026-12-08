export interface ProjectStats {
  visibility?: 'public' | 'private'
  status?: 'active' | 'on hiatus' | 'archived'
  commits?: number
  started?: string
  language?: string
}

export interface Project {
  slug: string
  name: string
  description: string
  url?: string
  repo?: string
  note?: string
  why?: string
  stats?: ProjectStats
  /** Last updated date in YYYY-MM or YYYY-MM-DD format. */
  updatedAt?: string
  stack?: string[]
  highlights?: string[]
  body?: string[]
}

export const projects: Project[] = [
  {
    slug: 'bullpen',
    name: 'bullpen',
    description: 'the office my ai agents work in.',
    note: 'i message leon, the chief of staff agent, on telegram. leon briefs the others and writes me a morning report.',
    why: 'i have more ideas than time to steer them.',
    stats: { visibility: 'private', status: 'active' },
  },
  {
    slug: 'kegrun',
    name: 'kegrun',
    description: 'turns my running plan into workouts on my watch.',
    stats: { visibility: 'private', status: 'active' },
  },
  {
    slug: 'vivoot',
    name: 'vivoot',
    description: 'a trivia game for parties.',
    note: 'players scan a qr code and join from their phones.',
    stats: { visibility: 'private', status: 'active' },
  },
  {
    slug: 'matchamap',
    name: 'matchamap',
    description: 'a map of matcha spots.',
    url: 'https://matchamap.club',
    note: 'find a matcha spot, read reviews and leave your own.',
    why: 'it started as a collab with a friend who makes matcha content. i wanted an easy way to pull up her picks while walking around toronto. it never quite got off the ground and is on hiatus for now, but i plan to come back to it.',
    stats: {
      visibility: 'public',
      status: 'on hiatus',
      commits: 375,
      started: '2025-09',
      language: 'typescript',
    },
    updatedAt: '2026-08',
    stack: ['react', 'typescript', 'maps'],
  },
  {
    slug: 'kgeng-dev',
    name: 'kgeng.dev',
    description: 'this site.',
    url: 'https://kgeng.dev',
    repo: 'https://github.com/keving3ng/kgeng.dev',
    note: 'my website and blog. posts and recipes are written in notion.',
    why: 'i wanted to build it myself for fun, and it felt cleaner than a blog template. keeping drafts in notion keeps me organized, though i may swap that out later.',
    stats: {
      visibility: 'public',
      status: 'active',
      commits: 93,
      started: '2025-08',
      language: 'typescript',
    },
    updatedAt: '2026-11',
    stack: ['react', 'typescript', 'tailwind', 'cloudflare pages', 'notion'],
  },
  {
    slug: 'workbench',
    name: 'workbench',
    description: 'where my agents get their tickets.',
    note: 'a python server with a rest api, an mcp adapter and a sqlite database. agents claim a ticket, work on it and leave notes.',
    why: 'i needed one place to track ideas and plans for a growing list of side projects. the bigger goal is an autonomous software factory at home. i have more ideas than time to steer them, and it’s a good way to try out ai tools and see where engineering is headed.',
    stats: {
      visibility: 'private',
      status: 'active',
      commits: 32,
      started: '2026-10',
      language: 'python',
    },
    updatedAt: '2026-10',
    stack: ['python', 'sqlite', 'mcp'],
  },
  {
    slug: 'vivisualizer',
    name: 'vivisualizer',
    description: 'instagram analytics tracker.',
    note: 'a private dashboard for impressions, follower growth and how each post did.',
    why: 'i wanted more control over the raw numbers, charts for the ones that matter, and a text export i can drop straight into a chatbot for suggestions.',
    stats: {
      visibility: 'private',
      status: 'active',
      commits: 197,
      started: '2026-04',
      language: 'typescript',
    },
    updatedAt: '2026-05',
  },
  {
    slug: 'overpour',
    name: 'overpour',
    description: 'pourover coffee brew tracker and timer.',
    note: 'ratio calculators, extraction recipes, and brew logging.',
    why: 'i wanted full control over how i brew, without ads or bloat, in something simple i could host myself.',
    stats: {
      visibility: 'private',
      status: 'active',
      commits: 8,
      started: '2026-10',
      language: 'javascript',
    },
    updatedAt: '2026-03',
  },
  {
    slug: 'keg-tool',
    name: 'keg tool/jonas-config workflow',
    description: 'puts new versions of my apps on my server.',
    note: 'a command line tool that deploys containers to unraid and takes a backup first.',
    why: 'i wanted every app to deploy the same way. clear, boring tools also work far better when ai agents are the ones deploying.',
    stats: {
      visibility: 'private',
      status: 'active',
      commits: 181,
      started: '2026-03',
      language: 'shell',
    },
    updatedAt: '2026-09',
  },
  {
    slug: 'keglab',
    name: 'jonas/keglab setup',
    description: 'the server in my home.',
    note: 'nas storage, container workloads, local git mirrors, and a private npm registry.',
    why: 'home servers are fun. it started as a media server, and once i had spare compute sitting around it made sense to host my own tools on it too.',
    stats: {
      visibility: 'private',
      status: 'active',
    },
    updatedAt: '2026-09',
  },
  {
    slug: 'personal-utilities',
    name: 'personal utilities',
    description: 'small tools i made for myself.',
    note: 'vball tracker, keg-watch, keg-wm and drinkiediary, among others.',
    why: 'it’s fun to fix my own day-to-day problems with a small tool.',
    stats: {
      visibility: 'private',
      status: 'active',
      commits: 176,
      started: '2026-03',
      language: 'typescript',
    },
    updatedAt: '2026-07',
  },
]

export function findProject(slug: string | undefined): Project | undefined {
  if (!slug) return undefined
  return projects.find((p) => p.slug === slug)
}

/** The projects the homepage names. Everything else is on /work. */
export const FEATURED_PROJECT_SLUGS = ['overpour', 'kegrun', 'vivoot', 'vivisualizer', 'matchamap']
