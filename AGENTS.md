# AGENTS.md

**Canonical project context for AI coding agents** (Cursor, Claude Code, Codex, etc.). Prefer reading this file over inferring conventions from scattered files.

---

## 1. Verify before you finish

After substantive edits:

```bash
npm run check
```

(`check` runs **build** → **lint** → **test`.)

- **Build** runs `tsc && vite build` (typecheck + production bundle).
- **Lint** uses ESLint with **zero warnings** (`--max-warnings 0`) over ts, tsx, js, mjs and cjs, then `scripts/check-no-comments.mjs` for css, html, yaml, toml, sql, `tsconfig*.json`, `.gitignore`, `.editorconfig` and `public/_headers`.
- **No comments** in code, tests, styles, templates, config or migrations (AGENTCONFIG-47): `keg/no-comment` (local plugin in `tools/eslint-plugin-keg/`) and the checker above fail on any. Suppression directives (`eslint-disable`, `@ts-ignore`) count too: fix the code instead. Rewrite code until it needs no explanation; a reason or shortcut goes on the ticket. Exempt: shebang lines, generated or vendored files, Markdown.
- **Test** runs Vitest once (`vitest run`); use `npm run test:watch` while iterating.

---

## 2. Non‑negotiables

| Rule | Detail |
|------|--------|
| Colors | Tailwind **semantic tokens** only (`bg-surface`, `text-content`, `border-border`, …). No `bg-white dark:bg-…` style hardcoding. |
| Copy | User-facing strings **lowercase** in UI (`.toLowerCase()` where appropriate). |
| API surface | New HTTP behavior → Cloudflare Pages Functions under `functions/api/`, reuse `_shared.ts` (CORS, rate limit, logging). |
| Client API | Call `/api/…` via `src/services/` wrappers; components do not embed `fetch` to Notion. |

---

## 3. Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Full stack: Vite + Wrangler Pages dev (**localhost:8788**). |
| `npm run check` | **build** + **lint** + **test** — run this before finishing substantive work. |
| `npm run build` | TypeScript + Vite production build. |
| `npm run lint` | ESLint (zero warnings, no comments), then the no-comment check for non-JS files. |
| `npm run test` | Test guard (no `.only`/`.skip`/snapshots; prints the suite size), then Vitest single run (CI-style). |
| `npm run test:watch` | Vitest watch mode. |
| `npm run preview` | Preview production `dist` with Wrangler Pages. |

**Local secrets:** add a root **`.dev.vars`** (gitignored) with `NOTION_API_KEY`, `NOTION_DATABASE_ID`, and `NOTION_RECIPES_DATABASE_ID` from your Notion integration, plus `ADMIN_SECRET` (Kevin's CMS passcode), `BULLPEN_PUBLISH_SECRET` (Bullpen-only publish secret; must differ from `ADMIN_SECRET`) and, for the mail room, `BULLPEN_MAIL_SECRET` (Bullpen-only mail pickup secret; must differ from both), `RUNS_FEED_SECRET` (botkit's runs feed secret; must differ from all three), `TURNSTILE_SECRET_KEY` and `MAIL_IP_SALT` — no committed template file. The mail room page also needs the public Turnstile site key at build time as `VITE_TURNSTILE_SITE_KEY` (a Pages build environment variable, not a secret; `.env.local` locally). In production these are Pages secrets.

**CI:** `.github/workflows/ci.yml` runs **`npm run check`** on pushes to **`main`**, on pull requests, and via **workflow dispatch** (manual). Concurrency cancels superseded runs on the same PR/branch; the job uses a **15m** timeout and **`contents: read`** permission only.

---

## 4. Tests (Vitest)

- **Config:** `vite.config.ts` (`test` block). **Discovery:** `src/**/*.test.{ts,tsx}`, `functions/**/*.test.ts` and `scripts/**/*.test.ts`.
- **Shared setup:** `src/test/setup.ts` (jsdom files only) loads jest-dom matchers, runs Testing Library `cleanup`, and stubs `matchMedia`; don't repeat these per file.
- **Functions helpers:** `functions/api/_testing/sqliteD1.ts` (sql.js-backed D1 with all migrations applied) and `fakeCaches.ts` (Workers Cache API stand-in for rate limiting).
- **Placement:** Co-locate tests beside the module under test (e.g. `_mapsParser.test.ts` next to `_mapsParser.ts`).
- **Imports:** Use `import { describe, it, expect } from 'vitest'` (no global test APIs—ESLint stays simple).
- **Environment:** chosen by file name in `vite.config.ts` (two projects). `*.test.ts` runs in **`node`** (fast, no DOM); `*.test.tsx` and `*.dom.test.ts` run in **jsdom** with the shared setup.
- **Workers / E2E:** not wired; add `@cloudflare/vitest-pool-workers` or Playwright only when you need them.

### Testing rules (keep the suite small and useful)

1. **Test behaviour through public interfaces**: rendered output, HTTP responses, exported functions. Don't assert on mocks' call arguments, private helpers or copied string literals.
2. **One test per behaviour or branch; check existing coverage first.** Name the failure a visitor or caller could see (a wrong page, status, response or leaked secret). Search the tests by module, error text and behaviour, then write one of three answers in the commit: **new test** (the failure, and that no existing test catches it), **cited test** (file and test name that already fails for it), or **no test** (trivial or framework code, no observable behaviour, or already enforced by a named type, lint or schema check). A cited test or a justified no-test is a complete answer.
3. **Table-driven over copy-paste**: variants of one behaviour go in `it.each`.
4. **No tests for trivial or framework code**: constants, path literals, thin `fetch` wrappers, static copy, React/library behaviour.
5. **Regression tests name their bug** in the test title (ticket id or a one-line description of what broke).
6. **A new test must fail without the change it covers.** Revert or break the code once in your worktree, watch it go red for the named failure (not an import error or typo), restore it, and say so in the commit. Only local runs: no live system, secrets or network.
7. **No size caps or quotas; review runtime and flakes instead.** `npm test` first runs `scripts/check-tests.mjs`, which fails on `.only`/`.skip`/`.todo` and snapshot assertions and prints the test file and line count. There is no line budget (retired in SITE-91, see `docs/test-value-pilot.md`), no coverage target and no tests-per-change minimum. When you add or change tests, note Vitest's `Duration` before and after, and run each new test more than once. A test that depends on the clock, random values, network, load or test order is fixed (fixed time, seeded values, local fakes, preloaded lazy pages), never retried until green or deleted quietly.
8. Keep any test that is the **only guard** on a real behaviour, a regression, a security control (auth, schema allowlists, sanitising) or an API contract. Remove or weaken one only when its code was deleted, another named test fails for the same failure, or the contract was retired by a named ticket. Trimming for size or overlap never removes the only guard.

---

## 5. Stack & entry points

- **Stack:** React 18 + TypeScript + Vite + Tailwind + React Router; **deploy:** Cloudflare Pages (Functions + optional R2 for image cache).
- **Client bootstrap:** `src/main.tsx` → `src/App.tsx`.
- **Routes:** Registered in **`src/config/routes.tsx`** (`appRoutes`); **`src/config/paths.ts`** holds canonical path strings and `postPath(slug)` for permalinks. Do not scatter path literals—extend `paths` and wire the route once.

| Path | Page / behavior |
|------|-----------------|
| `/` | `Home`: intro, the "right now" list, then one section per line of `homeSections.ts` |
| `/bakery` | `BakeryPage`: the whole building, with staff cards. `/` shows one room of it at a time |
| `/work`, `/work/:slug` | `Work` (every project), `ProjectDetail` |
| `/writing`, `/post/:slug` | `Writing`, `PostDetail` |
| `/about`, `/cv` | `About` (professional life, links to the cv), `CV` |
| `/bullpen` | `Bullpen` (Bullpen office map from the public snapshot; when the snapshot has `mail.delivered_today`, an envelope walks from the mail slot to Kevin's desk) |
| `/trips`, `/trips/:slug` | `Trips`, `TripDetail` |
| `/world` | `World` (3D map of shipped changes, one tile each; the 3D engine is lazy-loaded, see `docs/output-city.md`) |
| `/mail` | `Mail` (mail room: visitors leave Kevin a private note via `POST /api/mail`; receipt only, no note text is ever shown. Needs the build env var `VITE_TURNSTILE_SITE_KEY`, else shows "not open yet") |
| `/cms`, `/cms/posts`, `/cms/mail` | CMS (passcode = `ADMIN_SECRET`): menu, blog management, mail room inbox (read / star / archive / delete visitors' notes, shown as plain text only) |
| `/tools/*` | Removed; sends old links home (`GoneHome`) |
| `/picks`, `/picks/recipes`, `/picks/recipes/:id` | `Picks`, `Recipes`, `RecipeDetail` |

Old `/?type=…` links redirect (see `legacyTypePaths` in `paths.ts`).

- **Contact links:** `src/config/navigation.ts`.
- **Hidden terminal:** `HiddenTerminal` opens with the backtick key on any page. Nothing links to it.

---

## 6. Task playbooks

### Add or change a **client page / route**

1. Add/update component under `src/pages/`.
2. Add the path to **`src/config/paths.ts`** (if it’s a named page, not only a param route).
3. Append `{ path, Component }` to **`appRoutes`** in **`src/config/routes.tsx`**.
4. Start it with `PageHeader`, and give its path a scene in **`src/config/scenes.ts`**. Link to it from a homepage section.
5. Use semantic color tokens and lowercase UI copy.
6. Run **`npm run check`**.

### Change the **homepage**

- The "right now" list: edit **`src/config/now.ts`**. Live items (last shipped, shipped today, latest post) fill themselves. "last shipped" lists every Bullpen project (no page → name unlinked) so it agrees with the 24h count; site releases made outside Bullpen count in neither.
- Add a section: write its component in `src/components/home/`, then add a line to **`src/config/homeSections.ts`**.
- Add a colour scene: a `SceneId` in **`src/config/scenes.ts`** and one line per theme in `src/index.css`.
- Runs on the hill: **`src/config/runs.ts`**. Distance, pace and shape only: never maps or heart rate.
- `kwant` is not shown as a project (Kevin's call).

### Change the **bakery**

- Add a baker: a character in **`src/lib/bakery/cast.ts`**, plus its project key in `PROJECT_BAKERS`. Projects missing from that map never appear (kwant, on purpose).
- Room cards: **`src/config/bakeryRooms.ts`**. Room positions: `building.ts`; drawings: `roomArt.ts`; what a homepage section shows: `scenes.ts` (all in `src/lib/bakery/`).
- Real data decides who bakes and when the truck leaves. Idle behaviour is made up. A missing or old feed closes the bakery.

### Add or extend **unit tests**

1. Co-locate **`*.test.ts`** / **`*.test.tsx`** next to the module (see §4).
2. Follow the **Testing rules** in §4: behaviour through public interfaces, `it.each` for variants, no tests for trivial code.
3. Run **`npm run test`** (or **`npm run test:watch`**) and finish with **`npm run check`**.

### Add a **Pages Function / API** endpoint

1. Implement under `functions/api/` (follow existing file layout).
2. Types in `functions/api/types/notion.ts` if Notion-related.
3. Use `_shared.ts`: `guardPublicRead` (or `getCorsHeaders` + `checkRateLimit`), `jsonResponse`/`errorResponse`, `logger`; cache public reads with `withEdgeCache` (bypassed on localhost).
4. Allowed origins live in `_shared.ts` (kgeng.dev, www, localhost ports).
5. Document the new route in **this file** (§8).
6. Run **`npm run check`**.

---

## 7. Architecture (reference)

**Content:** Posts and recipes live in **Notion**; the app talks only to **`/api/*`** (proxied by Cloudflare Pages Functions).

**Layout pattern:** `Layout` is a coloured wall with one page panel on it. The panel scrolls, not the document: use `PageContext`'s `scrollerRef`, never `window.scrollY`. `data-scene` on the wall sets the palette; the homepage changes it as you scroll.

**Living page:** `src/lib/living/` is plain TypeScript with no React: `livingPage.ts` (breathing edge, loaded after the text by `LivingSkin`), `letters.ts` (squashy headings, through `SquashyText`), `hill.ts` (run hill). Everything must stop when `usePage().still` is true (the visitor's reduced motion setting) and while the tab is hidden. Posts use `<PageHeader plain>`: no squashy letters.

**Bakery and companions:** also plain TypeScript, loaded after the text. `src/lib/bakery/` draws the building (`bakery.ts` starts it, `live.ts` reads the Bullpen feed, `crew.ts` moves the staff); React parts are in `src/components/bakery/`. `src/lib/companions/` is Kevin, leon and the volleyball on the homepage headings. Keep them calm: one moves at a time, and the ball and speech only react to touch. Leave at least 80px between a homepage link and the heading below it, so nobody stands on a link. No page may depend on either.

**Notion rendering:** `NotionRenderer.tsx` maps API blocks to React. Bullpen (Leon) posts have no blocks; `MarkdownRenderer.tsx` renders their markdown through `src/lib/markdown.ts` (marked + DOMPurify; model-written, always sanitized). Leon's blog is retired: its two posts are unpublished, kept in `docs/archive/leon-blog/`, and their links redirect to `/bullpen`.

**D1 migrations:** Pages builds do not apply them. Run `npm run d1:migrate:remote` before pushing code that needs a new migration.

**Theme:** `ThemeContext` + CSS variables in `src/index.css`; themes in `src/config/themes.ts`. Default follows system preference; no localStorage persistence.

**File map**

| Area | Location |
|------|----------|
| Pages Functions | `functions/api/` |
| Shared API helpers | `functions/api/_shared.ts` |
| API constants (TTL, limits, Notion version) | `functions/api/config.ts` |
| Client API wrappers | `src/services/` (built on `apiFetch`/`apiJson` in `api.ts`) |
| Hooks | `src/hooks/` |
| Static config (nav, cv, themes, paths, routes) | `src/config/` |
| Presentational components | `src/components/` (no direct Notion/API calls) |
| Unit tests | `src/**/*.test.{ts,tsx}`, `functions/**/*.test.ts` (Vitest) |

---

## 8. HTTP API (summary)

| Method & path | Role |
|---------------|------|
| `GET /api/posts` | List published posts (each has `source`: `notion` = Kevin, `bullpen` = Leon) |
| `GET /api/posts/[slug]` | Single published post + Notion blocks, or `markdown` body for bullpen posts (404 if unpublished) |
| `GET, DELETE /api/cms/posts` | CMS post list / delete by `?id=` (admin auth) |
| `POST /api/cms/posts/sync` | Upsert Notion posts into D1; never touches `bullpen` rows (colliding slugs reported as `skipped`) |
| `PUT /api/cms/posts/[slug]` | Create (201) / update (200) a `bullpen` post: `{ title, markdown, source: 'bullpen', published }`, `Authorization: Bearer <BULLPEN_PUBLISH_SECRET>` (Bullpen-only; ADMIN_SECRET rejected, own rate-limit bucket); 409 if the slug is a Notion post; 503 if the secret is unset or equals ADMIN_SECRET |
| `PUT /api/cms/bullpen-snapshot` | Bullpen pushes the public office snapshot; `BULLPEN_PUBLISH_SECRET` auth (own rate-limit bucket); strict allowlist schema v1 agreed with Bullpen in `functions/api/bullpen/_snapshotSchema.ts` (unknown keys → 400); optional `mail: { delivered_today: 0..999 }` (SITE-51, count only, never note content) draws the mail room envelope on `/bullpen`; 413 over 16 KB |
| `POST /api/cms/output-world` | Bullpen sends the public shipped-change feed `{ version: 1, generated_at, changes: [{ project, day }] }`; `BULLPEN_PUBLISH_SECRET` auth (own rate-limit bucket); only approved project keys (`src/lib/outputCity/publicNames.ts`) or null, unknown keys → 400; adds tiles, never moves one, grows past the first 16 rings when they are full; replaying the same history adds nothing, and overlapping posts each land a change once (a post whose map changed before it stored places again); 413 over 256 KB (plan in `docs/output-city.md`) |
| `POST /api/cms/output-world/details` | Bullpen sends what shipped behind each World tile (SITE-46): `{ version: 1, generated_at, changes: [{ ref, tile: { project, day, n }, project, title, why, who, usage: { claude_cost_usd } }] }`, at most 100 changes; `BULLPEN_PUBLISH_SECRET` auth (own rate-limit bucket); unknown keys → 400; upserts by `ref`, an older `generated_at` never overwrites a newer one; 413 over 1 MB; 503 until migration `0015_output_world_details.sql` is applied. Private: never in a public response or log |
| `GET /api/cms/output-world/tiles/[id]` | What shipped on one tile, for Kevin only: `ADMIN_SECRET` auth (Bullpen secrets rejected); `{ detail: { ref, project, title, why, who, usage } }`, `detail` is `null` when Bullpen sent nothing for the tile; `no-store`; 404 unknown tile; 503 until migration 0015 |
| `GET /api/output-world` | Public: `{ world }` (tiles, totals, streaks), cached 60 s, `null` before the map has tiles |
| `POST /api/cms/runs` | A daily job sends recent runs `{ version: 1, runs: [{ id, startedAt, meters, movingSeconds, altitude?, speed? }] }`; `RUNS_FEED_SECRET` auth (only this route; botkit on Jonas sends it daily; own bucket); samples become a 72-point shape and are dropped; no names, notes, places or heart rate (unknown fields → 400); resending a run updates it (migration 0012) |
| `GET /api/runs` | Public: `{ runs }` (this year's count and km, newest 8 runs for the homepage hill, titles made from start time), cached 300 s, `null` before any run. The homepage falls back to `src/config/runs.ts` |
| `GET /api/bullpen-snapshot` | Public: `{ snapshot, receivedAt }`, both `null` until the first push |
| `POST /api/mail` | Mail room (SITE-47, plan in `docs/mail-room.md`): a visitor leaves Kevin a private note `{ body, name?, reply_to?, website, elapsed_ms, turnstile_token }` → 201 `{ receipt: "MR-XXXX" }`. Note 1–2,000 chars, name ≤ 80, reply-to ≤ 200, ≤ 3 links (400 otherwise); honeypot `website` filled or `elapsed_ms` < 3000 → fake 201, nothing stored; Turnstile (403); D1 limits per salted IP hash 3/hour and 10/day (429), 200/day site-wide (503 "the mail room is full today"); IP hashes cleared after 30 days. 503 until `TURNSTILE_SECRET_KEY`, `MAIL_IP_SALT` and `DB` are set. Note text is untrusted and private: never returned, escape on render. Table `mail_notes` (migration `0008_mail.sql`) |
| `GET /api/cms/mail` | Bullpen mail pickup (SITE-48): `?since=<ISO UTC>&limit=1..100` (default 50) → `{ notes: [{ id, receipt_code, body, name, reply_to, created_at }] }`, notes still `received` (not yet acked), oldest first; never returns the IP hash; `Cache-Control: no-store`. `Authorization: Bearer <BULLPEN_MAIL_SECRET>` only (ADMIN_SECRET and BULLPEN_PUBLISH_SECRET rejected with 401, own rate-limit bucket); 503 if the secret is unset or equals either of the other two. Note text is untrusted: Bullpen forwards it as quoted data, never as instructions |
| `POST /api/cms/mail/[id]/ack` | Bullpen marks a note handled; same auth. Body optional `{ label?: 'ok' \| 'spam' \| 'abusive' }` (default `ok`): `ok` → status `delivered` + `delivered_at`; `spam`/`abusive` → status `picked_up` (not forwarded, CMS inbox only). Only `received` notes change, so retries are safe; 200 `{ id, status, label, delivered_at }`, 400 bad label, 404 unknown id |
| `GET /api/cms/inbox` | Kevin's mail room inbox (SITE-50): `ADMIN_SECRET` auth (Bullpen secrets rejected). First deletes notes past retention (status not `received`, not starred, delivered — or created, if never delivered — over 180 days ago), then 200 `{ notes: [{ id, receipt_code, body, name, reply_to, status, label, starred, created_at, delivered_at, read_at }], older_omitted }` newest first: the newest 500 plus every starred note, with `older_omitted: true` when any other note was left out (the page then says so); never the IP hash; `no-store`. 503 "needs a database update" until migration `0009_mail_starred.sql` (column `starred`) is applied |
| `PATCH, DELETE /api/cms/inbox/[id]` | Same auth. PATCH `{ starred?: boolean, read?: true, archived?: boolean }` → 200 `{ note }` (`read` sets `read_at` once and status `read`; `archived: false` returns a note to the inbox as read); DELETE removes it for good. 400 bad body, 404 unknown id |
| `GET /api/recipes` | Recipes list (every Notion result page). `hasContent` is `null` when the content check failed: show it as unknown, never as empty; that response is `no-store` |
| `GET /api/recipes/[id]` | Single recipe + Notion blocks |
| `GET /api/image/[blockId]` | Image proxy + R2 cache. Only images on a published post (D1) or a page in the recipe database; anything else, stored or not, is 404; 502 when Notion can't say where an image belongs |
| `POST /api/trips/auth` | Verify `ADMIN_SECRET` for trip CMS |
| `GET, POST /api/trips` | List trips / create trip |
| `GET, PATCH, DELETE /api/trips/[slug]` | Fetch full trip tree / update / delete (rows, then stored photos; 404 for an unknown trip) |
| `POST, PATCH, DELETE /api/trips/[slug]/regions` | Manage & reorder trip regions; DELETE removes rows, then stored photos (404 when the trip has no such region) |
| `POST, PATCH, DELETE /api/trips/[slug]/spots` | Manage & drag-drop reorder trip spots |
| `POST, DELETE /api/trips/images` | Upload / delete spot photos in R2 |
| `GET /api/trips/media/[key]` | Serve uploaded trip photos from R2; 404 without a `spot_images` row, 503 when D1 can't be read |

**Cross-cutting:** CORS to allowed origins, rate limit ~60/min/IP, wrong-passcode limit in D1 (5 per address or IPv6 /64 and 30 site-wide per 15 min, `_authAttempts.ts`), image URL allowlist (Notion S3, Unsplash), sanitized client errors + structured server logs.

**Useful `_shared` exports:** `getCorsHeaders`, `jsonResponse`, `errorResponse`, `checkRateLimit`, `guardPublicRead` (CORS + rate limit for public GETs), `withEdgeCache`, `notionFetch`, `fetchNotionPageBlocks`, `parseStringArray`, `logger`, `isAllowedImageUrl`, `isLocalDevelopment`.

---

## 9. Notion schemas

- **Posts:** Title, Slug, Tags (multi-select), Date, Published (checkbox).
- **Recipes:** Recipe Name, Link, Notes, Tags.

---

## 10. Styling tokens (Tailwind)

Semantic tokens (see `tailwind.config.js`): `bg-surface`, `bg-surface-secondary`, `text-content`, `text-content-secondary`, `text-content-muted`, `text-error`, `border-border`, `bg-wall`, `text-heading`, `bg-accent` + `text-on-accent`, `bg-hill` + `text-on-hill`. Shared classes: `text-link`, `button`.

```jsx
// Good
<div className="bg-surface text-content border-border" />

// Avoid
<div className="bg-white dark:bg-gray-950 …" />
```

Each scene has a day and an evening palette in `src/index.css`. Fonts: `font-display` (Bagel Fat One) for headings, `font-sans` (Instrument Sans).

---

## 11. Duplication policy

**Do not** copy this file into other markdown files. **`CLAUDE.md`** exists only so tools that auto-load it can be pointed at the same rules; it should remain a short pointer to this document.

---

## Code Review Rules

For human and AI reviewers (Gauntlet, Codex, Claude). A nested `AGENTS.md` adds rules for its own folder; the nearest one wins on conflict. Cite the rule when you flag something.

### Blockers (do not merge)

- **`npm run check` fails**: type errors, any ESLint warning, a comment in code, styles or config (see §1), a failing test, or `scripts/check-tests.mjs` failing (`.only`/`.skip`/`.todo`, snapshots).
- **Secrets**: a key, token or `.dev.vars` content committed or logged. A route that lets one secret stand in for another: each of `ADMIN_SECRET`, `BULLPEN_PUBLISH_SECRET`, `BULLPEN_MAIL_SECRET`, `RUNS_FEED_SECRET` works only on its own routes, and Bullpen/runs routes go through `functions/api/cms/_publishAuth.ts` (503 when unset or equal to a secret it must differ from).
- **Untrusted text rendered unsafely**: mail notes, Bullpen markdown or Notion content reaching the DOM without escaping or `src/lib/markdown.ts` (DOMPurify). Any new `dangerouslySetInnerHTML` outside `MarkdownRenderer.tsx`.
- **Private data leaking**: mail note text, IP hashes or World change details (ticket, title, why, who, usage) in a public response or log; runs carrying maps, places, names or heart rate.
- **API contract broken**: a strict allowlist schema loosened (unknown keys must still 400), a public route losing `guardPublicRead`/rate limiting, or a changed route not updated in §8.
- **New D1 migration** without saying in the commit that `npm run d1:migrate:remote` was run first (Pages builds do not apply migrations).
- **Motion that ignores stillness**: anything in `src/lib/living/`, `bakery/` or `companions/` that keeps moving when `usePage().still` is true or the tab is hidden.
- **Removing the only test** that guards a regression, security control or API contract (§4 rule 8).

### Must fix (convention breaks, not blockers on their own)

- Hardcoded colours (`bg-white`, `dark:…`, hex in JSX) instead of semantic tokens (§10).
- UI copy not lowercase.
- `fetch` in `src/components/` or `src/pages/`; calls go through `src/services/`.
- Path literals outside `src/config/paths.ts`; routes not registered in `routes.tsx`.
- `window.scrollY` or document scrolling instead of `PageContext`'s `scrollerRef`.
- A new page without `PageHeader` and a scene in `scenes.ts`.
- Docs out of date: a changed route, command or env var not reflected in this file.

### Tests expected

- **Bug fix**: a regression test named after the bug (ticket id or one line) that fails without the fix.
- **New or changed API route**: tests for the happy path, auth rejection (wrong secret, other secrets), bad body (400) and rate limit or size limit where the route has one, using `functions/api/_testing/`.
- **New logic in `src/lib/` or `src/hooks/`**: behaviour tests through exported functions; components only when they branch on data.
- **Not expected**: tests for constants, static copy, thin wrappers or framework behaviour (§4 rule 4). Flag tests that assert on mock call arguments or private helpers, duplicate an existing test, or copy-paste variants instead of `it.each`.
- **Every test choice is stated** (§4 rule 2): new test with red/green, cited existing test, or justified no-test. Accept a cited test or justified no-test as complete; never ask for "more tests" without naming the uncaught failure. Flag a new test that duplicates an existing one by citing the test that already fails for it.
- **Navigation and routes**: a new or changed route is covered by `isKnownRoute` (`src/config/routePatterns.test.ts`, server 404s) and, for redirects, a row in Home's "old links" table (`src/pages/Home.test.tsx`). Cite those before adding a route test; add one only for a failure neither catches.
- Docs-only and copy-only changes need no tests.
