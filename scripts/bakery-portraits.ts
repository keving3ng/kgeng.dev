// BULLPEN-124: square portraits of the bakery cast, for use as Telegram bot profile pictures.
// Draws with the site's own figure code (src/lib/bakery/figure.ts), never by hand, so rerun it when the cast changes:
//   npx vite-node scripts/bakery-portraits.ts            (all of the cast)
//   npx vite-node scripts/bakery-portraits.ts leon keg   (only these ids)
// Writes docs/bakery-portraits/<id>.png, 1024x1024, on a plain background that reads well as a small circle.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { CHARACTER_IDS, type CharacterId } from '../src/lib/bakery/cast'
import { figureMarkup, heightOf } from '../src/lib/bakery/figure'

const OUTPUT_DIR = join(import.meta.dirname, '..', 'docs', 'bakery-portraits')
const PORTRAIT_PIXELS = 1024
const BACKGROUND = '#fff4e0'
/** The figure fills this share of the square, so a circular crop never clips a hat or the feet. */
const FIGURE_SHARE = 0.75
/** Feet are at 0 0 and everything else is above them, so the figure is shifted down by half its height. */
const SQUARE_UNITS = 100
const FOOT_ROOM = 6

function portraitSvg(id: CharacterId): string {
  const scale = (SQUARE_UNITS * FIGURE_SHARE) / heightOf(id)
  const footY = SQUARE_UNITS / 2 + (heightOf(id) * scale) / 2 - FOOT_ROOM * scale
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PORTRAIT_PIXELS}" height="${PORTRAIT_PIXELS}" viewBox="0 0 ${SQUARE_UNITS} ${SQUARE_UNITS}">
<rect width="${SQUARE_UNITS}" height="${SQUARE_UNITS}" fill="${BACKGROUND}"/>
<g transform="translate(${SQUARE_UNITS / 2} ${footY}) scale(${scale})">${figureMarkup(id)}</g></svg>`
}

function requestedIds(args: string[]): CharacterId[] {
  if (args.length === 0) return CHARACTER_IDS
  const unknown = args.filter((arg) => !CHARACTER_IDS.includes(arg as CharacterId))
  if (unknown.length > 0) throw new Error(`unknown cast ids: ${unknown.join(', ')} (known: ${CHARACTER_IDS.join(', ')})`)
  return args as CharacterId[]
}

async function main(): Promise<void> {
  mkdirSync(OUTPUT_DIR, { recursive: true })
  for (const id of requestedIds(process.argv.slice(2))) {
    const png = await sharp(Buffer.from(portraitSvg(id))).png().toBuffer()
    writeFileSync(join(OUTPUT_DIR, `${id}.png`), png)
    console.log(`wrote docs/bakery-portraits/${id}.png`)
  }
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
