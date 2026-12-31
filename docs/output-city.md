# Output world

A 3D map of what has shipped, at `/world` (linked from `/bullpen`). One shipped change is one hex tile,
grouped into islands by project. A time slider replays the map from empty. It replaces the earlier
isometric city idea.

## What the page shows

- Public only. Text is labels and numbers: project names, "changes shipped", dates and streaks. Tapping a
  tile shows its project name and day. Nothing else about a change is stored or served.
- Approved project names are in `src/lib/outputCity/publicNames.ts` (`PUBLIC_PROJECT_NAMES`). Every other
  project's changes share one unnamed island (the mountains) and carry no name anywhere. Boardroom was added on
  2026-12-21 (Kevin: "Show it by name"); before that Bullpen's full history carried it by key and the feed got 400.
- Today's tiles get scaffolding and a light beam that shows from the overview.
- The project panel (tap a tile, then the project button) tells the project's story as a timeline with streaks
  (SITE-67, design A of `docs/design/world-project-stories/`): its one line from /work, four facts, then ship days
  newest first with streaks, quiet spells and milestones. `src/components/world/ProjectStory.tsx`, logic in
  `src/lib/outputWorld/story.ts`.
- Landmarks mark real moments: a stone circle on the first change, an obelisk on every 500th, a balloon on the
  busiest day (`src/world3d/marks.js`). Tapping one says what it is. A boat waits beside each island that shipped
  in the last 7 days.
- The top button opens the totals and a list of places and landmarks. Choosing one flies there and opens its card,
  so the map can be explored with a keyboard or a screen reader. The map takes arrow keys, `+` and `-` when
  focused, and tapping an island's label flies to it.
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

## The island map

The page decides where each tile is drawn (`src/lib/outputWorld/islands.ts`, SITE-111). Each project has a spine, an
amount of roughness and sometimes offshore islets. Its tiles take the cheapest free cell next to its own shore, by
distance to the spine plus smooth noise, which gives uneven coasts and bays. A cell that touches another project's
island is skipped, so water always separates them. Tiles are placed in `id` order, so the map is the same on every
load and later tiles never move earlier ones. Changing a spine or the noise does move land. `vivisualizer` grows as
a ring around the lagoon.

`src/world3d/design.js` designs terrain, roads and props from those cells, and `src/world3d/kits.js` holds the
landmark, village and height profile of each smaller island. A place's buildings can change as it grows; its tiles
do not. The page's water and shadow area widen to fit the land (`waterBox`).

The database still stores a `q`, `r` cell for every tile, chosen by `src/lib/outputWorld/layout.ts` when the feed
arrives (one cell per tile, growing ring by ring, SITE-90). The page no longer draws from those cells.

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

1. `npm run d1:migrate:remote` (adds the tables and the seed).
2. Pages secret `BULLPEN_PUBLISH_SECRET` must be set (already used by the other Bullpen routes).
3. Push the code; Pages deploys it.
4. Bullpen sends its feed to `POST /api/cms/output-world` when it is ready; until then the seed is the data.
