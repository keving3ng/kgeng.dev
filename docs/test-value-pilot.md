# Test-value pilot (SITE-91)

The shared test-value rules (kegclaude `docs/test-value-rules.md`, AGENTCONFIG-53) applied to kgeng.dev, following
the Bullpen pilot (BULLPEN-269): measure, move the hard cap to the baseline plus 10% for the transition, review real
examples, then retire the cap once the checks that replace it are shown to work. Scope: navigation and route behaviour
across the site and its server functions. The rules themselves now live in `AGENTS.md` §4 and the Code Review Rules.

## The hard cap that was there

`scripts/check-test-budget.mjs` failed `npm test` when test files went over `MAX_TEST_LINES` non-blank lines. It named no
exit. Measured on `main` at `d2aaa05`: **56 test files, 2,533 lines, cap 2,535**. 35 commits since 2026-12-08 raised the
cap to fit their own tests (for example SITE-83 "the suite was at 2274/2275, and these are the only tests on the trips
CMS auth control"). It never stopped a test; it only made each ticket raise it.

## Transition (commit 1)

Cap set to the baseline plus 10%, rounded up: 2,533 × 1.1 = 2,786.3 → **2,787**. Bans unchanged.

## Review of navigation and route tests (commit 2)

Existing coverage cited, each checked by breaking the code in the worktree and restoring it:

| Behaviour | Test that fails when it breaks |
|---|---|
| Unknown URL answers 404, known pages and param routes 200 (server) | `src/config/routePatterns.test.ts` `isKnownRoute`, `functions/notFound.test.ts` catch-all rows |
| Every public page has its own canonical and social tags | `functions/pageMeta.test.ts` |
| Old `/?type=…` links, `/tools/*` and `/cv` open the right page | `src/pages/Home.test.tsx` "old links" and "no back button … after a redirect" |
| A page turn never shows the loading note (SITE-86) | `src/components/PageTurnRouter.test.tsx` |
| Instant turn on no support, reduced motion, same page, `/world` | `src/lib/pageTurn.test.ts` |
| Bakery `?card=` read back and rejected | `src/components/bakery/cardParam.test.ts` |
| Hidden terminal `cd`/`open` navigate | `src/config/commands.test.ts` |

**Useful, kept.** `PageTurnRouter.test.tsx`: with `lazyPage` changed to always show the loading fallback, it is the only
test of 416 that fails. Unique regression guard (§4 rule 8).

**Redundant, cut.**

- Home "old links" row `/cv`: with the cv redirect pointed at `/writing`, "shows no back button on the first page of a
  visit, even after a redirect" fails too (same URL, same heading, same render).
- notFound catch-all row `/picks/recipes/abc → 200`: with the recipe route removed, `isKnownRoute` row
  `/picks/recipes/abc-123 → true` fails too, and `/trips/some-trip → 200` still guards the catch-all's 200 path.

**Justified no-additions.** `legacyTypePaths.bullpen` has no row: it is one constant entry in a map whose lookup the
`project` and `post` rows already exercise (§4 rule 4). No other gap with a distinct visible failure was found, so no
route test was added.

**Flake found and fixed.** On this machine (load average about 9), the full suite failed 3 of 3 runs on "old links >
/?type=project" (and once `/?type=post`): the redirect's first visit to a lazily loaded page took longer than Testing
Library's 1 s wait. It passed 3 of 3 runs of the file on its own. Fix: the test preloads the target pages through
`loadRoute` before rendering. After: 3 of 3 full runs green. Red check: with `/?type=project` pointed at `/writing` the
row still fails. CI had stayed green throughout (less load).

## Retirement (commit 3)

Replacement checks, shown working by planting a probe test file and running the script (each exited 1 with the line
named): `it.only`, `it.skip`, `it.todo`, `toMatchInlineSnapshot`. With those and the review rules in `AGENTS.md` (state
new / cited / no-test, red/green, protect the only guard, runtime and flakes), the line cap and its check are removed.
The script is now `scripts/check-tests.mjs`; it keeps the bans and prints the file and line count as a report, not a
gate. No size cap replaces it.

## Runtime and flakes

`npm test` / `vitest run`, Vitest `Duration`, on a shared machine whose load swung between 3 and 9:

| | Runs | Result | Duration |
|---|---|---|---|
| Before (main) | 3 | 1–2 failed of 416 every run (the flake above) | 112 s, 123 s, 81 s |
| After | 3 | 414 of 414 passed | 104 s, 53 s, 34 s |
| Changed files only (`Home.test.tsx`, `notFound.test.ts`), after | 5 | 13 of 13 passed | 2.4–3.4 s |

Runtime follows machine load, not the change: no test was added and the preload replaces imports each test already did.
