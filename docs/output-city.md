# Output city — approved design and build plan (SITE-36)

**Status:** design and public project names approved by Kevin on 2026-12-08 ("Approved, file build
tickets"), after trying the local preview built from real history
(`node scripts/output-city/build-preview.ts`). Nothing is published yet; the build tickets below do that.

## Approved design

- An isometric city beside the Bullpen map. One neighbourhood per project; streets are commit scopes.
- Each **shipped change** (a ticket, not a commit; dated by when its last commit landed) adds a floor.
  Full buildings (8 floors) start a new one beside them, so busy streets become blocks.
- Cranes on buildings that grew that day, lit windows for ships in the last 7 days, dark districts after
  30 quiet days, a grey sign on neighbourhoods with partial history.
- A time slider replays the city from an empty lot, with a daily activity strip under it.
- **Public:** the city, totals, streaks and approved project names. Floor dates only: no ticket ids or
  text, authors or street names (`toPublicCity` in `src/lib/outputCity/history.ts`).
- **Private, behind Kevin's login:** click a building to see what shipped, why, who built it, and usage
  where known.

## Approved public project names

`src/lib/outputCity/publicNames.ts` (`PUBLIC_PROJECT_NAMES`): the 17 projects Bullpen already shows on
`/bullpen`. Any project not on the list shows as an unnamed neighbourhood until Kevin adds it.

## Build tickets

1. **Bullpen: export daily shipped-change history.** Per project and day, the shipped changes from
   Workbench completed tickets (by completion date; imported historical tickets must not count as shipped
   on their import date), Keg releases and Bullpen runs. Push it to kgeng.dev with the existing publish
   secret. Private fields (title, why, who, usage) travel separately from public counts.
2. **kgeng.dev: store history and serve the public city.** D1 table for shipped changes, an authenticated
   `POST /api/cms/output-city` for Bullpen, and a cached public `GET /api/output-city` returning only
   `toPublicCity` output filtered by `PUBLIC_PROJECT_NAMES`, plus totals and streaks.
3. **kgeng.dev: public city page.** Port the preview renderer to a React page beside `/bullpen` (semantic
   colour tokens, lowercase copy): city, time slider, activity strip, totals and streaks.
4. **kgeng.dev: private building detail.** Behind Kevin's CMS login: an authenticated detail route and the
   click-a-building panel (what shipped, why, who, usage where known).
5. **Later, optional: BULLPEN-59 tie-in.** Jonas as the power plant, services as buildings.
