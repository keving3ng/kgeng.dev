/**
 * Output city (SITE-36): project names that may appear in the public city.
 *
 * Kevin approved this list with the preview design on 2026-12-08 ("Approved, file build tickets").
 * It is the list the preview proposed: every project Bullpen already shows publicly on /bullpen.
 * Projects not listed here (including any added to Bullpen later) show as an unnamed neighbourhood
 * until Kevin adds them. Keys are Bullpen project keys.
 */
export const PUBLIC_PROJECT_NAMES: ReadonlySet<string> = new Set([
  'bullpen',
  'claudespace',
  'icloud-mover',
  'keg-discord',
  'keg-watch',
  'kegclaude',
  'kegrun',
  'kgeng-dev',
  'kwant',
  'matchamap',
  'overpour',
  'partiful-api',
  'tv-but-better',
  'vball-tracker',
  'vivisualizer',
  'vivoot',
  'workbench',
])
