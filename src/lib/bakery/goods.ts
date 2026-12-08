/** Small things people carry, as svg markup centred on 0 0. */
export const GOODS = {
  croissant: '<path d="M-11 5C-10-8 10-8 11 5 6-1-6-1-11 5z" fill="#e8962e" stroke="#a65a12" stroke-width="1.5"/><path d="M-5-3l2 5M0-5v6M5-3L3 2" stroke="#a65a12" stroke-width="1.5"/>',
  loaf: '<path d="M-11 6v-7c-4-7 26-7 22 0v7z" fill="#d88a35" stroke="#95540f" stroke-width="1.5"/><path d="M-5-4l3 4M1-5l3 4" stroke="#ffe0a3" stroke-width="2"/>',
  bagel: '<circle r="7" fill="none" stroke="#95540f" stroke-width="7.500"/><circle r="7" fill="none" stroke="#dd9a48" stroke-width="5"/><path d="M-6-4l1 1M4-6l1 1M6 4l1 0M-4 6l1 0" stroke="#fff3d0" stroke-width="2"/>',
  bun: '<path d="M-10 5C-10-9 10-9 10 5z" fill="#8a4b25" stroke="#56290e" stroke-width="1.5"/><path d="M-7-1q7 5 14 0" stroke="#f6dfb4" stroke-width="2.5" fill="none"/>',
  roll: '<circle r="8.500" fill="#8dc63f" stroke="#4d7d12" stroke-width="1.5"/><path d="M0 0a2.5 2.5 0 0 1 3 3 5.500 5.500 0 1 1-1-8" fill="none" stroke="#f4fbe0" stroke-width="2.5"/>',
  boule: '<circle r="9" fill="#f2c14e" stroke="#a87812" stroke-width="1.5"/><path d="M0 0q-4-5 0-9M0 0q7 0 8 5M0 0q-4 4-8 3" stroke="#a87812" stroke-width="1.8" fill="none"/>',
  donut: '<circle r="6.500" fill="none" stroke="#b5702b" stroke-width="8"/><circle r="6.500" cy="-.8" fill="none" stroke="#ff8fc0" stroke-width="5.500"/><path d="M-6-4l2 0M3-7l1 2M6 2l0 2M-4 5l2 1" stroke="#fff" stroke-width="1.8"/>',
  cupcake: '<path d="M-7 0H7L5 9H-5z" fill="#12aebd"/><path d="M-9 1c-2-6 4-6 4-8 2-5 8-5 10 0 1 2 6 2 4 8z" fill="#fff" stroke="#d948d0" stroke-width="1.5"/><circle cy="-10" r="2.8" fill="#ff5a4d"/>',
  bunlet: '<path d="M-8 4C-8-8 8-8 8 4z" fill="#efc27a" stroke="#b07a2c" stroke-width="1.5"/>',
  dough: '<path d="M-10 5c-1-9 4-11 10-10 7 0 11 3 10 10z" fill="#fff7e2" stroke="#b58f4c" stroke-width="1.5"/>',
  ticket: '<path d="M-6-9H6V9L3 7 0 9-3 7-6 9z" fill="#fff" stroke="#2a1636" stroke-width="1.2"/><path d="M-3-4h6M-3 0h6M-3 4h3" stroke="#ff5a4d" stroke-width="1.8"/>',
  board: '<rect x="-7" y="-9" width="14" height="18" rx="2" fill="#95540f"/><path d="M-5-6h10V7H-5z" fill="#fff"/><path d="M-3-3h6M-3 0h6M-3 3h4" stroke="#2a1636" stroke-width="1.3"/>',
  mug: '<path d="M-5-5h10V4q0 2-2 2h-6q-2 0-2-2z" fill="#fff" stroke="#2a1636" stroke-width="1.2"/><path d="M5-3q5 0 0 6" fill="none" stroke="#2a1636" stroke-width="1.5"/>',
  phone: '<rect x="-4" y="-7" width="8" height="14" rx="2" fill="#2a1636"/><circle cy="-4" r="1.5" fill="#7de0ff"/>',
  book: '<path d="M-9-5q5-2 9 1 4-3 9-1V5Q4 3 0 6-4 3-9 5z" fill="#fff" stroke="#2a1636" stroke-width="1.3"/><path d="M0-4V6" stroke="#2a1636"/>',
} as const

export type Good = keyof typeof GOODS

/** Draws the baking into every `data-good` group inside `root`. */
export function fillGoods(root: Element): void {
  root.querySelectorAll<SVGGElement>('[data-good]').forEach((group) => {
    const good = group.dataset.good
    if (good && good in GOODS) group.innerHTML = GOODS[good as Good]
  })
}
