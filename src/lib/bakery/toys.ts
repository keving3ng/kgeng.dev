import type { RoomId } from './building'

/**
 * Small things in the rooms that do something when tapped. Each one plays a css animation (src/index.css, `.bakery-toy`)
 * and stays still for visitors who ask for reduced motion. Drawn in room coordinates, like ROOM_ART.
 */

export type ToyKind = 'wiggle' | 'swing' | 'pop' | 'ring' | 'spin'

const toy = (kind: ToyKind, label: string, markup: string): string =>
  `<g data-toy="${kind}" class="bakery-toy" role="button" aria-label="${label}">${markup}</g>`

export const TOYS: Partial<Record<RoomId, string>> = {
  lunch: toy('wiggle', 'the plant', '<path d="M262 154v-18h22v18z" fill="#b8633d"/><path d="M273 136c-14-4-16-22-12-26 7 4 10 11 11 18 0-12 5-22 13-25 2 13-2 27-12 33z" fill="#2f8f6b"/>'),
  gym: toy('swing', 'the punching bag', '<path d="M186 0v32" stroke="#2a1636" stroke-width="2.5"/><rect x="176" y="32" width="20" height="46" rx="9" fill="#e8322b"/><path d="M176 44h20M176 66h20" stroke="#a8201b" stroke-width="3"/>'),
  leon: toy('pop', 'the cuckoo clock', '<path d="M140 76l18-16 18 16v26h-36z" fill="#7a3f24"/><circle cx="158" cy="86" r="8" fill="#fff6ea"/><path d="M158 81v5h4" stroke="#2a1636" stroke-width="2" fill="none"/><path d="M158 102v14" stroke="#ffd873" stroke-width="2"/><circle cx="158" cy="118" r="3.5" fill="#ffd873"/>'),
  orders: toy('ring', 'the bell', '<path d="M86 94c0-9 6-13 10-13s10 4 10 13z" fill="#ffd873"/><path d="M84 94h24" stroke="#b57700" stroke-width="3"/><circle cx="96" cy="79" r="2.5" fill="#b57700"/>'),
  founder: toy('spin', 'the globe', '<path d="M253 40v-4h14v4z" fill="#57233f"/><circle cx="260" cy="25" r="11" fill="#5aa9da"/><path d="M253 19c4 2 6 6 4 10M264 17c-2 4 2 8 6 8" stroke="#79b52c" stroke-width="4" fill="none"/>'),
}

/** Plays the toy's animation again from the start. */
export function playToy(toyElement: Element): void {
  toyElement.classList.remove('is-playing')
  toyElement.getBoundingClientRect()
  toyElement.classList.add('is-playing')
}
