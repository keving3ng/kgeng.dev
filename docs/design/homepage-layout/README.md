# Homepage layout design pass (2026-12-13)

Throwaway mockups for choosing a homepage layout. Nothing here is built into the site.
`mockups.html` renders them (`#a`, `#b` or `#c`). The scene in each mockup is cropped from the current-page screenshot.

## Current page (`current-desktop.png`, `current-phone.png`)

What's weak:

- **Hierarchy:** the name and bio are strong. Below them, the "now" list gives projects, the last-shipped line, the 24h count and the latest post the same weight, so nothing stands out.
- **The scene floats:** on desktop the bakery scene sits small and vertically centred in the pink area to the right, with empty pink above and below it. It doesn't line up with the card.
- **Duplicate status:** "19 things shipped" shows up twice, once in the pill under the scene and once in the now list. The pill (the info box) is too small to read at a glance.
- **Rhythm:** the "see the whole bakery" button and the pill sit loose on the pink, outside any surface. On desktop the card runs edge to edge vertically while the right side is mostly empty.
- **Above the fold on phone:** the scene is cut off at the top (the label and globe are clipped). The bakery button floats between the scene and the card, and the now list and last-shipped are below the fold.

## Options

| | Layout | Trade-off |
|---|---|---|
| A | Scene on top as a centred hero; under it one wide card: name and bio on the left, now list and a status box on the right | Scene gets top billing and everything fits above the fold on desktop, but the name drops to second place |
| B | Keep the two columns. The right column becomes a framed scene plus a real info box (status, last shipped, bakery button) aligned to the card top | Smallest change and it fixes the floating and the duplicate count, but the scene stays secondary |
| C | One centred column: name, bio, then the scene as a wide window inside the card, then "building" and "lately" side by side | Reads best on phone and is the calmest, but leaves wide side margins on desktop and needs more scrolling |

**Recommendation: B.** It keeps the current character, fixes the specific problems (the floating scene, the duplicate status, the tiny info box), and folds in the open info-box height and status-section tickets from the 2026-12-10 audit without a rebuild.
