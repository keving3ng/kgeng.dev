import type { Good } from './goods'
import type { Hat } from './hats'
import type { StationKind } from './stations'

/**
 * Who lives in the bakery: looks, personality and what they do when there is no work.
 * To add someone, add an id and an entry here, and their project's key to PROJECT_BAKERS.
 * kwant stays out of every room (Kevin's call).
 */

export type CharacterId =
  | 'leon' | 'bullpen' | 'workbench' | 'kegrun' | 'overpour' | 'matchamap' | 'vball' | 'vivi' | 'vivoot' | 'keg' | 'temp' | 'kevin'

export type Pastime = StationKind | 'nap' | 'pace' | 'selfie'

export interface Character {
  name: string
  /** Colour of the body, and a darker one for the legs. */
  colour: string
  shade: string
  halfWidth: number
  halfHeight: number
  /** Walking speed, per second. A room is 300 wide. */
  speed: number
  bounce: number
  hat: Hat | null
  mouth: 'flat' | 'smile' | 'wave' | 'open'
  /** What they bake, if they bake. */
  good: Good | null
  job: string
  trait: string
  lines: string[]
  /** Pastimes and how much they like each one. */
  likes: Partial<Record<Pastime, number>>
  /** Their page under /work, if they have one. */
  projectSlug?: string
}

export const CAST: Record<CharacterId, Character> = {
  leon: {
    name: 'leon', colour: '#ff6b3d', shade: '#c8401a', halfWidth: 17, halfHeight: 18, speed: 78, bounce: 3, hat: 'top', mouth: 'flat', good: null,
    job: 'general manager', trait: 'walks around with a clipboard. hides in the office to shoot paper balls.',
    lines: ['quick question. it’s not quick.', 'writing that down.', 'i’ll put it in the report.', 'nobody saw that miss.'],
    likes: { hoops: 4, type: 2, pace: 2 },
  },
  bullpen: {
    name: 'bullpen', colour: '#8b5cf6', shade: '#6236cf', halfWidth: 18, halfHeight: 21, speed: 66, bounce: 2, hat: 'chef', mouth: 'flat', good: 'croissant',
    job: 'head baker', trait: 'proud, exact, and will not be rushed.',
    lines: ['nobody touch my dough.', 'it needs another hour.', 'who turned up the oven?'],
    likes: { eat: 3, read: 3, cooler: 1 }, projectSlug: 'bullpen',
  },
  workbench: {
    name: 'workbench', colour: '#2f7df6', shade: '#1857bd', halfWidth: 16, halfHeight: 17, speed: 92, bounce: 2, hat: 'pencil', mouth: 'smile', good: 'loaf',
    job: 'takes the orders', trait: 'neat freak. straightens things that are already straight.',
    lines: ['who moved my tickets?', 'everything has a place.', 'that’s not in the right column.'],
    likes: { order: 7, cooler: 2, read: 2 }, projectSlug: 'workbench',
  },
  kegrun: {
    name: 'kegrun', colour: '#17a673', shade: '#0b7650', halfWidth: 14, halfHeight: 19, speed: 150, bounce: 6, hat: 'band', mouth: 'smile', good: 'bagel',
    job: 'running coach', trait: 'has never once walked anywhere.',
    lines: ['this is zone 2.', 'stairs are free hills.', 'who’s up for an easy 10?'],
    likes: { tread: 6, lift: 3, court: 2 }, projectSlug: 'kegrun',
  },
  overpour: {
    name: 'overpour', colour: '#a8683d', shade: '#744021', halfWidth: 16, halfHeight: 16, speed: 124, bounce: 4, hat: 'steam', mouth: 'open', good: 'bun',
    job: 'barista', trait: 'on cup nine.',
    lines: ['one more cup and i’ll calm down.', 'i can hear colours.', 'sixteen to one. always.'],
    likes: { pour: 8, cooler: 1, pong: 2 }, projectSlug: 'overpour',
  },
  matchamap: {
    name: 'matchamap', colour: '#79b52c', shade: '#4d7d12', halfWidth: 20, halfHeight: 15, speed: 42, bounce: 1, hat: 'leaf', mouth: 'smile', good: 'roll',
    job: 'on hiatus', trait: 'can fall asleep in any room, including the gym.',
    lines: ['i’m not asleep. i’m on hiatus.', 'five more minutes.', 'mm.'],
    likes: { nap: 8, garden: 4, cafe: 3 }, projectSlug: 'matchamap',
  },
  vball: {
    name: 'vball tracker', colour: '#12aebd', shade: '#077985', halfWidth: 17, halfHeight: 17, speed: 128, bounce: 5, hat: 'visor', mouth: 'open', good: 'boule',
    job: 'keeps score', trait: 'turns everything into best of seven.',
    lines: ['best of seven.', 'that was in.', 'i’m not competitive. i’m winning.'],
    likes: { court: 6, pong: 7 },
  },
  vivi: {
    name: 'vivisualizer', colour: '#f0569a', shade: '#b92b69', halfWidth: 16, halfHeight: 18, speed: 84, bounce: 3, hat: 'bow', mouth: 'smile', good: 'donut',
    job: 'runs the socials', trait: 'posts first, eats second.',
    lines: ['wait, don’t eat it yet.', 'get my good side. i’m round.', 'the donut is doing numbers.'],
    likes: { selfie: 6, cafe: 3, garden: 2 }, projectSlug: 'vivisualizer',
  },
  vivoot: {
    name: 'vivoot', colour: '#d948d0', shade: '#96228f', halfWidth: 18, halfHeight: 17, speed: 108, bounce: 6, hat: 'party', mouth: 'open', good: 'cupcake',
    job: 'morale', trait: 'hosts trivia whether or not you are playing.',
    lines: ['question four. no phones.', 'wrong, but i liked it.', 'final round!'],
    likes: { cooler: 6, eat: 3, pong: 3, garden: 2 }, projectSlug: 'vivoot',
  },
  keg: {
    name: 'keg', colour: '#7c8aa5', shade: '#4c5a75', halfWidth: 20, halfHeight: 18, speed: 74, bounce: 2, hat: 'cap', mouth: 'flat', good: null,
    job: 'delivery driver', trait: 'if it’s in the truck, it’s shipped.',
    lines: ['if it’s in the truck, it’s shipped.', 'i know a shortcut.', 'delivered. it’s healthy.'],
    likes: { dock: 8, eat: 2, cooler: 1 }, projectSlug: 'keg-tool',
  },
  temp: {
    name: 'the temp', colour: '#f6dfb4', shade: '#c9a565', halfWidth: 14, halfHeight: 14, speed: 96, bounce: 3, hat: 'badge', mouth: 'wave', good: 'bunlet',
    job: 'helps out with small jobs', trait: 'it is always the temp’s first day.',
    lines: ['hi! it’s my first day.', 'where’s the flour?', 'have we met?'],
    likes: { cooler: 4, eat: 3, pace: 4 }, projectSlug: 'personal-utilities',
  },
  kevin: {
    name: 'kevin', colour: '#f2c096', shade: '#2c3a73', halfWidth: 12, halfHeight: 24, speed: 82, bounce: 2, hat: null, mouth: 'smile', good: null,
    job: 'founder', trait: 'has more ideas than time.',
    lines: ['what did i come in here for?', 'is this in the half marathon plan?', 'that smells good.'],
    likes: { desk: 4, tread: 2, type: 2, cafe: 2, read: 2, garden: 1, eat: 1 },
  },
}

export const CHARACTER_IDS = Object.keys(CAST) as CharacterId[]

/** Bullpen project key to the baker who looks after it. Projects that are not listed have no baker. */
export const PROJECT_BAKERS: ReadonlyMap<string, CharacterId> = new Map([
  ['bullpen', 'bullpen'],
  ['workbench', 'workbench'],
  ['kegrun', 'kegrun'],
  ['overpour', 'overpour'],
  ['matchamap', 'matchamap'],
  ['vball-tracker', 'vball'],
  ['vivisualizer', 'vivi'],
  ['vivoot', 'vivoot'],
  // Small jobs go to the temp.
  ['claudespace', 'temp'],
  ['icloud-mover', 'temp'],
  ['keg-discord', 'temp'],
  ['keg-watch', 'temp'],
  ['kegclaude', 'temp'],
  ['kgeng-dev', 'temp'],
  ['partiful-api', 'temp'],
  ['tv-but-better', 'temp'],
])

/** Who looks after a project on /work: its own baker, else whoever has it in PROJECT_BAKERS, else the temp. */
export function bakerOfProject(slug: string): CharacterId {
  const own = CHARACTER_IDS.find((id) => CAST[id].projectSlug === slug)
  return own ?? PROJECT_BAKERS.get(slug) ?? 'temp'
}
