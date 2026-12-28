# Output world

A 3D map of what has shipped, at `/world` (linked from `/bullpen`). One shipped change is one hex tile,
grouped into places by project. A time slider replays the map from empty. It replaces the earlier
isometric city idea.

## What the page shows

- Public only. Text is labels and numbers: project names, "changes shipped", dates and streaks. Tapping a
  tile shows its project name and day. Nothing else about a change is served to visitors.
- Approved project names are in `src/lib/outputCity/publicNames.ts` (`PUBLIC_PROJECT_NAMES`). Every other
  project's changes share one unnamed place (the mountains) and carry no name anywhere. Boardroom was added on
  2026-12-21 (Kevin: "Show it by name"); before that Bullpen's full history carried it by key and the feed got 400.
- Today's tiles get scaffolding and a light beam that shows from the overview.
- The project panel (tap a tile, then the project button) tells the project's story as a timeline with streaks
  (SITE-67, design A of `docs/design/world-project-stories/`): its one line from /work, four facts, then ship days
  newest first with streaks, quiet spells and milestones. `src/components/world/ProjectStory.tsx`, logic in
  `src/lib/outputWorld/story.ts`.
- Kevin only (SITE-46): after the CMS login (`/cms`, then "world", in the same tab) the card of a tapped tile also
  shows what shipped, why, who built it, the ticket, and Claude usage where known.
  `src/components/world/TileDetails.tsx`; a visitor's page never asks for it.
- Phone and desktop show the same map. `prefers-reduced-motion` shows the settled map and replays in steps.
  Without WebGL 2 the page lists the totals per project instead.

## Data

Public feed, sent by Bullpen (`POST /api/cms/output-world`, `Authorization: Bearer <BULLPEN_PUBLISH_SECRET>`):

```json
{ "version": 1, "generated_at": "2026-12-08T10:00:00Z", "changes": [{ "project": "workbench", "day": "2026-12-07" }] }
```

- One entry per shipped change: an approved project key or `null`, and the calendar day it shipped (the
  day in Kevin's time zone, `America/Toronto`). No ticket ids, titles, authors, usage or times.
- Send the whole history each time. Changes that already have a tile are skipped, new ones add tiles.
  Unknown fields and project keys that are not approved are rejected with 400 and nothing is stored.
  Two posts can overlap: a post stores its tiles only if the map still has the tile count it placed them
  against, otherwise it reloads and places again (up to 3 times), so overlap never answers 500 or doubles a
  change (SITE-90).
  Bullpen's history feed (`src/history/feed.ts`, days of shipped changes) maps onto it by dropping every
  field except `project` and the day, and sending `null` for projects that are not approved.
- Schema and validation: `src/lib/outputWorld/feed.ts`. Route: `functions/api/cms/output-world.ts`.
- `GET /api/output-world` is public and cached for 60 seconds: `{ world }` with the tiles (`id`, `project`,
  `day`, `q`, `r`), `totals` and `streaks`. `world` is `null` until the map has tiles.
- D1: migration `0010_output_world.sql` (tables, and a trigger that refuses to change a placed tile) and
  `0011_output_world_seed.sql` (the first data: the changes shipped so far, reduced to the public fields).

## Private details (SITE-46)

Bullpen sends them apart from the public feed (`POST /api/cms/output-world/details`, same bearer secret; the format is
in Bullpen's `docs/OPERATIONS.md`, "Private shipped-change details"). They live in their own table,
`output_world_details` (migration `0015_output_world_details.sql`), which `GET /api/output-world` never reads.

- `ref` is the ticket id; a change is stored once and updated by it.
- `tile: { project, day, n }` finds the tile: the `n`th (from 0) of that project and day, ordered by tile `id`. When two
  changes claim one tile, the newer `generated_at` wins.
- `GET /api/cms/output-world/tiles/[id]` reads one tile's change and accepts only Kevin's passcode (`ADMIN_SECRET`).
- Schema: `src/lib/outputWorld/details.ts`. Storage: `functions/api/output-world/_details.ts`.
- Until the migration is applied both routes answer 503 and the public map is unaffected.

## The saved map

A placed tile never moves, and new changes only add tiles. `src/lib/outputWorld/layout.ts` is the only
place that decides where an added tile lands. It is deterministic. Each project has an anchor on the map
(already reserved for approved projects that have no changes yet); a new tile takes the free cell next to
existing land that is cheapest for its project (near its anchor, inside its own territory, snug against
land). The four middle cells stay water, so land around them makes the lake. The map fills every cell up to 16
steps from the middle first; once those are taken (813 tiles, reached on 2026-12-16) it grows one ring at a
time, so a feed never fails for lack of room (SITE-90). The page's water and shadow area widen to fit land
past the first 16 rings (`waterBox` in `src/world3d/design.js`). The page designs terrain, roads, the river and props from the tiles (`src/world3d/design.js`),
so a place's buildings can change as it grows; its tiles do not.

## Code

- `src/world3d/`: the engine in plain JavaScript (three.js, instanced rendering). `mount.js` is the entry
  (`mount.d.ts` types it); `design.js` designs the world from the tiles; `scene.js` draws it.
- `src/pages/World.tsx`: the page markup (semantic colour tokens). The engine loads on this route only.
- First load on a phone (SITE-55): `index.html` preloads `/api/output-world` on `/world`, the page paints the
  header from that data (`src/world3d/headline.js`, shared with the engine so it writes the same text), and only
  then starts the engine and the 1 MB of models. The wall's moving skin is off on this page. Shaders compile
  with `compileAsync`, so the first frame does not block the main thread.
- `public/world/`: packed models, index and atlas, fetched at runtime. Models are from the KayKit Medieval
  Hexagon Pack by Kay Lousberg, CC0 (see `public/world/CREDITS.txt`).

## Release steps

1. `npm run d1:migrate:remote` (adds the tables and the seed, and the private details table).
2. Pages secret `BULLPEN_PUBLISH_SECRET` must be set (already used by the other Bullpen routes).
3. Push the code; Pages deploys it.
4. Bullpen sends its feed to `POST /api/cms/output-world` when it is ready; until then the seed is the data.
