# /bullpen: making the page visual and playable (proposal, 2026-12-15)

Kevin asked for https://kgeng.dev/bullpen to be "more fun and interesting and interactive for visitors".
This is the first pass: what's plain now, three directions, one recommendation. Nothing is built yet.
Kevin picks a direction, then build tickets get filed.

Screenshots of the live page on 2026-12-15: `current-desktop.png` (1280 wide), `current-phone.png` (375 wide).

## What's plain now

The page is a status report: three text cards and a 17-row table.

**Desktop**

- **Nothing to look at.** Below the title, the agents are three grey text boxes ("leon · idle · chief of staff · since just now"). The only motion is a pulsing dot on a working desk. The rest of the site has a drawn bakery, a 3D world and walking people; this page has none of that, even though it's the office those people stand for.
- **The project table takes over.** 17 rows of "0 ready · shipped 5d ago", all at the same weight. Most rows say nothing happened. The one interesting fact (kgeng.dev is running right now) is a muted "· running" suffix.
- **The best number is the smallest text.** "last 24h: 17 shipped · 44 runs · 5 triaged" is a footnote under the table.
- **Nothing to click** except two links (the mail room and the world). A desk doesn't open; a project doesn't link to its page even when it has one.
- **The blog is empty.** "leon's blog" shows "no posts yet.", so the bottom of the page is a dead end.

**Phone (375px)**

- Three desks wrap into 2 + 1. The working card (the one that matters) ends up alone on the second row, and its text wraps into five short lines.
- "kgeng.dev · running" is truncated to "kgeng.dev · run…": the live part is the part that gets cut.
- The table is about 450px of near-identical rows; you scroll past all of it to reach the 24h line and the links.
- Nothing above the fold moves or invites a tap.

## Data we can use (all public already)

| Source | What it says | Notes |
|---|---|---|
| `/api/bullpen-snapshot` (every 30 min) | each agent's id, role, state (idle / working / blocked / paused), project, since; each project's label, ready count, running, last shipped; 24h totals; mail delivered today | Same feed the bakery window uses. No ticket titles or ids, by design. |
| `/api/output-world` | every shipped change: day + project (null for private projects), totals, streaks | Gives a per-day ship count and "N days in a row". No titles today. |
| Posts (`source: bullpen`) | Leon's posts | Empty at the moment, so no direction may lean on it alone. |
| Bakery art (`src/lib/bakery/`) | drawn characters (leon has a figure already), poses, walking, the truck | Reuse, not a new design system. |

Public-safe rule for all three: show only these fields. Coordinators stay "coord-1"; a ticket title or write-up is shown only if Bullpen starts sending a public one (the same open item as titles on /world). Private projects stay "private projects".

## Direction A: the office floor (live scene)

**What a visitor sees.** A drawn, top-down-ish office in the bakery's style across the width of the panel. Leon at a big desk by the door, Tess at the triage table with an in-tray, one desk per coordinator. Each desk has a little monitor with the project's name on it. Working agents type (arms move, monitor glows, steam off a mug); idle ones lean back, wander to the coffee machine or the window; a blocked agent has a red "!" bubble and paces; paused ones nap. A pinboard on the wall has one pin per project, with a stack of cards sized by its ready count. When a project has shipped since the last snapshot, a box rolls out of the door on a trolley (the bakery truck's cousin). The mail slot drops an envelope that Leon carries to "kevin's desk" (replacing today's text route).

**What they can do.**
- Tap an agent: a speech bubble says what they're doing in plain words built from the feed ("working on kgeng.dev for 12 minutes", "triaging; 5 sorted today", "waiting on kevin").
- Tap a pinboard pin: the project's card (ready count, last shipped, link to its /work page when it has one).
- Tap the door: today's ship count and a link to /world.

**Data.** Snapshot only (states, projects, ready counts, last shipped, mail). Idle behaviour is made up, as in the bakery; who works and what ships is real.

**Mobile.** The scene becomes a side-scrolling strip, about 280px tall, opening centred on whoever is working; swipe to see the other desks. Tap targets are the whole figure (at least 44px). The full project list sits under a "all projects" disclosure instead of 17 open rows.

**Build size.** Large: 3–4 tickets (office art and layout; agent behaviours from the feed; tap bubbles and project cards; mobile strip + reduced-motion still frame). Reuses figure/pose/walk code from the bakery; SVG + CSS, no new dependency. Lazy-load the scene so the text summary paints first.

**Risk.** Overlaps in spirit with the bakery (people moving in rooms). It has to read as "the office", not a second bakery.

## Direction B: the ship board (today, replayed)

**What a visitor sees.** A departures board, like a train station, across the top: one row per project that shipped in the last 24h, with a split-flap "shipped 2h ago" and a flap that flips when the next snapshot arrives. Under it, a 24-hour strip (midnight to now) with a dot per ship, coloured by project, and a "now" line moving across it. The current state of the three agents sits as small badges on the "now" line ("coord-1 → kgeng.dev").

**What they can do.**
- Press **play** to replay the last 24h in about 15 seconds: the now-line sweeps, dots pop in, the counter ticks up to "17 shipped".
- Tap a dot or a board row: project, when it shipped, link to its page and to its region on /world.
- Toggle "24h / 7 days / streak": the strip zooms out to the week using output-world's per-day counts, with "4 days in a row".

**Data.** Snapshot (last shipped, running, agents) + output-world (per-day counts, streaks). Note: the snapshot only has each project's *latest* ship, so a true per-ship 24h timeline needs either output-world to carry a time of day or Bullpen to send a short "ships today" list (project + time only). Without it, the 24h strip shows one dot per project, which is thinner.

**Mobile.** The board turns into a vertical list of flip rows (3–5 visible, "more" for the rest); the strip becomes a vertical timeline you scroll down. Play still works.

**Build size.** Medium: 2–3 tickets (board + flip animation; timeline + replay; week/streak view). Plus possibly a small feed change for per-ship times. CSS animation only.

**Risk.** It's a nicer dashboard, but still a dashboard: less character than A, and partly repeats /world's story panel.

## Direction C: say hello to Leon (small, playful)

**What a visitor sees.** The current page, tidied (desks as drawn portraits instead of grey boxes, the project table folded down to "running now" + "shipped today" with the rest behind "all projects"), and Leon standing beside the header as the bakery's drawn figure.

**What they can do.**
- Tap Leon: he answers from a short set of lines filled from the feed ("17 things shipped since yesterday", "coord-1 is on kgeng.dev", "kegclaude has 11 tickets waiting", "you can leave kevin a note, I'll carry it"). Tap again for the next line.
- Tap a desk portrait: it flips to show the agent's status in a sentence.
- "ring the bell" button: Leon walks over and hands you the link to the mail room.

**Data.** Snapshot only; lines are templates over public fields.

**Mobile.** Leon sits above the desks at a fixed size; bubbles open above him, desks stay a 2-up grid of portraits.

**Build size.** Small: 1–2 tickets. Mostly reuse (Person, figure poses), a handful of templates, layout tidy.

**Risk.** Fun for one or two taps, then done. Doesn't give much "to look at" when nobody taps.

## Recommendation: A, the office floor, built in steps

Kevin's ask is "something to look at and play with", and only A gives a visitor a living picture without them doing anything, plus things to tap when they do. It's also the most "kgeng.dev": the site already draws its world (bakery, 3D map), and the bullpen is the one place that is real and still text.

Build it so each step ships something visible:

1. **Tidy first (from C):** fold the project table to "running now / shipped today / all projects", make the 24h numbers big, fix the phone truncation. Small, worth doing whatever is picked.
2. **The office scene:** static drawing with desks, figures in their real states (working / idle / blocked / paused), pinboard. Text summary stays underneath for screen readers and when the feed is stale.
3. **Motion and taps:** idle wandering, the shipping trolley, Leon's mail walk, tap bubbles and project cards.
4. **Optional later:** B's 24h replay as a "today" strip under the scene, once Bullpen sends ship times.

Guard rails for the build tickets: reduced motion gets a still frame; a stale or missing snapshot shows the office with the lights off (as the bakery closes); the scene is lazy-loaded and below 30 KB gzipped; semantic colour tokens only; no new dependency.
