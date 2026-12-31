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
  updatedAt?: string
  stack?: string[]
  highlights?: string[]
  body?: string[]
}

export const projects: Project[] = [
  {
    slug: 'imm',
    name: 'imm',
    description: 'icloud media mover, a mac app that moves big photos and videos onto your own drive.',
    stats: { visibility: 'public', status: 'active' },
  },
  {
    slug: 'bullpen',
    name: 'bullpen',
    description: 'the office my ai agents work in.',
    note: 'i message leon, the chief of staff agent, on telegram. each project has its own coordinator agent. leon briefs them, checks in on them and sends me a morning brief.',
    body: [
      'tess, another agent, writes the missing spec when a ticket isn’t clear enough to start.',
      'routine changes deploy themselves through keg. protected ones wait until i approve them.',
      'the office map on this site is drawn from bullpen’s public snapshot.',
    ],
    why: 'i have more ideas than time to steer them.',
    stats: { visibility: 'private', status: 'active' },
  },
  {
    slug: 'kegrun',
    name: 'kegrun',
    description: 'turns my running plan into workouts on my watch.',
    note: 'it reads a training plan and pushes each workout to intervals.icu, which syncs it to garmin connect and on to my watch.',
    body: [
      'running it twice is safe: it only adds workouts the calendar doesn’t have yet, and never overwrites one. it can also list what’s scheduled and shift workouts by days or weeks.',
      'a telegram bot uses it too. the bot shows me a change first, and only writes it if nothing has moved since.',
    ],
    stats: { visibility: 'private', status: 'active' },
  },
  {
    slug: 'vivoot',
    name: 'vivoot',
    description: 'a trivia game for parties.',
    note: 'the host writes a quiz and opens a lobby. players scan a qr code and join from their phones, with no account or download.',
    body: [
      'questions can be multiple choice, multi-select, a number or a short answer. the server runs the clock and the scoring, then shows a leaderboard after each round and a podium at the end.',
      'if a phone refreshes or drops for a moment, the player lands back in the game.',
      'it runs on my home network: one game at a time, up to 50 players.',
    ],
    stats: { visibility: 'private', status: 'active' },
  },
  {
    slug: 'matchamap',
    name: 'matchamap',
    description: 'a guide to matcha cafes in toronto.',
    url: 'https://matchamap.club',
    note: 'a map and a list of cafes. each one has scores, a review, its drinks and its hours.',
    body: [
      'the reviews are ours. there are no user accounts and no user reviews.',
      'there’s also a list of matcha events, and an optional passport that stamps the cafes you’ve been to, saved in your browser.',
    ],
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
    body: [
      'it also has the bakery, the bullpen office, my runs and a 3d map of the changes my agents have shipped.',
      'a lot of the changes here are made by ai agents working tickets. a push to main deploys it.',
    ],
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
    note: 'a ticket board for my coding agents. an agent claims a ticket, reads the project’s notes, leaves questions on the ticket and records how it went.',
    body: [
      'everything lives in one sqlite file. agents reach it through mcp, a command line or a json api, and i read and review tickets on a small web page.',
      'it’s python with only the standard library: no packages and no build step.',
      'it doesn’t start agents or run any code. it only keeps track of the work.',
    ],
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
    note: 'a private dashboard that pulls views, reach, likes, comments, saves and shares for every reel from instagram’s api.',
    body: [
      'new reels are checked every 15 minutes, then less often as they get older.',
      'it can also read instagram’s zip exports for older posts, and has a tiktok connection.',
    ],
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
    description: 'a pour-over coffee timer.',
    note: 'a recipe library, a brew timer that walks you through each step, and portion scaling that resizes a recipe to the amount you want to brew.',
    body: [
      'your own recipes stay in your browser. there are no accounts and no brew history.',
      'it’s plain javascript with no framework, running on my home server.',
    ],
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
    name: 'keg tool',
    description: 'puts new versions of my apps on my server.',
    note: 'keg builds an app on jonas, checks a deploy plan, then releases it. every release gets an id i can roll back to.',
    body: [
      'it also holds each app’s config, routes and credentials. agents use it through mcp or a command line client, so they never run docker themselves or copy server secrets into a project.',
    ],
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
    name: 'jonas',
    description: 'the server in my home.',
    note: 'an unraid server. it stores my files and runs my apps in containers.',
    body: [
      'it also runs a private npm registry, a container registry, a secrets vault and grafana dashboards.',
    ],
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
    note: 'vball tracker manages the volleyball games i run: it pulls the guest list from partiful, tracks who has paid and keeps each player’s history.',
    body: ['keg-watch is two watch faces for my garmin.'],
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

export const FEATURED_PROJECT_SLUGS = ['overpour', 'kegrun', 'vivoot', 'vivisualizer', 'matchamap']
