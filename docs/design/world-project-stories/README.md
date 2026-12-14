# World project pages: three story designs (SITE-67)

**Decision (2026-12-14): Kevin picked A, timeline with streaks.** It is now the only project panel on /world; the
`?story=` flag, skyline and chapters are gone. The rest of this page is the record of the choice.

On /world, tapping a tile and then the project button opened a list of dates and nothing else
(`current-kgeng-dev.png`). These are three replacements. All three are live behind a flag, so you can try them on
your phone with real data:

- https://kgeng.dev/world?story=timeline
- https://kgeng.dev/world?story=skyline
- https://kgeng.dev/world?story=chapters

Without `?story=` the page still shows the old list. Pick one and it becomes the default; the other two and the flag go.

All three start with the project's one line from its /work page ("where my agents get their tickets.") and a link to it.
Everything else is worked out from the public ship days the world already has: milestones (first ship, 10th, 25th,
50th, 100th change), runs of days in a row, quiet spells of 3+ days, the busiest day, and "chapters" split by 5+ quiet days.

## A: timeline (`timeline-*.png`)

Four facts on top (first ship, best run, busiest day, longest quiet), then every ship day, newest first, on a rail.
Days in a row share a solid coloured rail and say "3-day streak"; gaps of 3+ days show as a dashed line with
"quiet for 15 days". Milestones get a badge. Reads like a changelog with a pulse. Long for busy projects.

## B: skyline (`skyline-*.png`)

The history as a street: one building per day, one floor per change, empty lots for quiet days, flags on the
buildings where a milestone landed, and a dotted line for the running total. Tap a building to read that day.
Milestones listed underneath. The most "world"-like and the quickest to read at a glance; the least detail per day.

## C: chapters (`chapters-*.png`)

A short paragraph tells the story ("first shipped on oct 21. since then, 85 changes on 13 of 53 days. best run: 3 days
in a row…"), then a calendar of squares (one per day, darker = more), then the history in chapters: "the start",
"back after 15 quiet days", newest first. Most like a story; the most text.

## What each change was: needs Bullpen

The kgeng-dev screenshots show one line per change. **Those lines are samples** taken from this site's public git
history (its repo is public), lined up with the right days, to show what the designs look like with them. The live
feed carries only a project and a day per change, so today every project looks like the workbench screenshots
(counts and milestones, no lines).

To show real lines, Bullpen's world feed needs an optional public `title` per change: a one-line summary of the
ticket or commit, sent only for public projects and only when Bullpen marks the ticket public, never ticket text.
The site already reads `title` when it is there; the store and `POST /api/cms/output-world` validation would take
it in the same ship. That is a Bullpen follow-up, not filed by this run.

## Also missing

Projects without a /work page (kwant, claudespace, icloud-mover, keg-discord, keg-watch, kegclaude, partiful-api,
tv-but-better, vball-tracker) have no one-line description yet, so they open straight onto the story.
