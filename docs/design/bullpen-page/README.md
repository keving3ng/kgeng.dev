# /bullpen: pick a direction (with pictures, 2026-12-20)

Replaces DOC-06A6A08C3A98 (the 2026-12-15 proposal, same three directions, no pictures).

**Which direction should /bullpen take: A, B or C?**

Rough mockups, nothing built. Same blue page, same fonts and the bakery's own drawn figures; the numbers are from the live page on 2026-12-15. Tess and the coordinators have no drawing yet, so they borrow the bakery's round-figure style for now.

## Today

| Desktop (1280) | Phone (375) |
|---|---|
| ![Today, desktop](current-desktop.png) | ![Today, phone](current-phone.png) |

Three grey text boxes and a 17-row table. Nothing to look at, nothing to tap.

## A. The office floor (recommended)

A drawn office: Tess at triage, the working coordinator at a glowing monitor, Leon by the ship door, a pinboard with one card per busy project. Tap anyone and they say what they're doing. The table folds into "all projects", and the 24h numbers get big.

| Desktop (1280) | Phone (375) |
|---|---|
| ![A, desktop](mockup-a-desktop.png) | ![A, phone](mockup-a-phone.png) |

**Tapped:** coord-1 answers in a speech bubble. On the phone the office is a strip you swipe; it opens on whoever is working.

| Desktop, tapped | Phone, tapped |
|---|---|
| ![A tapped, desktop](mockup-a-tapped-desktop.png) | ![A tapped, phone](mockup-a-tapped-phone.png) |

Why A: it's the only one that gives visitors something alive to look at before they tap anything, and it matches the bakery and the 3D world. It's also the biggest build (3 to 4 tickets).

## B. The ship board

A train-station departures board of everything shipped in the last 24 hours, with a "play today" timeline that replays the day in 15 seconds. Neat, but still a dashboard. 2 to 3 tickets, and a true timeline needs Bullpen to send ship times.

| Desktop (1280) | Phone (375) |
|---|---|
| ![B, desktop](mockup-b-desktop.png) | ![B, phone](mockup-b-phone.png) |

## C. Say hello to Leon

The current page tidied up, with Leon drawn beside the title. Tap him for the next line ("17 things shipped since yesterday"). Desks become portraits. Fun for a tap or two. 1 to 2 tickets.

| Desktop (1280) | Phone (375) |
|---|---|
| ![C, desktop](mockup-c-desktop.png) | ![C, phone](mockup-c-phone.png) |

## The files

`mockups.html` draws all of these (`#a`, `#t` for A tapped, `#b`, `#c`) using `figures.js`, which holds the bakery's figures as drawn by `src/lib/bakery/figure.ts`. Open it after `npm ci` so the site's fonts load.
