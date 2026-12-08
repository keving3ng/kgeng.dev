/** Hats and other headgear, as svg markup. 0 0 is the top of the head. */
export const HATS = {
  top: '<path d="M-17 2h34" stroke="#2a1636" stroke-width="5" stroke-linecap="round"/><path d="M-10 1v-17h20V1z" fill="#2a1636"/><path d="M-10-3h20" stroke="#ffd35c" stroke-width="4"/>',
  chef: '<path d="M-11 3v-9c-9-3-6-15 2-13 3-7 15-7 18 0 8-2 11 10 2 13v9z" fill="#fff" stroke="#cdbfe0" stroke-width="1.3"/><path d="M-11-1h22" stroke="#d9cfe8" stroke-width="2"/>',
  pencil: '<g transform="translate(17 14) rotate(24)"><path d="M-3-16h6V4L0 10-3 4z" fill="#ffd35c"/><path d="M-3-16h6v4h-6z" fill="#f0569a"/><path d="M-1.5 7L0 10l1.5-3z" fill="#2a1636"/></g>',
  band: '<path d="M-12 8q12-5 24 0" stroke="#fff" stroke-width="5" fill="none"/><path d="M-12 8q12-5 24 0" stroke="#ff5a4d" stroke-width="1.8" fill="none"/>',
  steam: '<path d="M-5-1c-4-5 4-6 0-11M5-1c-4-5 4-6 0-11" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round"/>',
  leaf: '<path d="M0 2v-7" stroke="#4d7d12" stroke-width="2.5"/><path d="M0-5c-12 1-12-8-11-10 8 0 11 4 11 10zM0-5c10 0 11-6 10-9-7 0-10 4-10 9z" fill="#b9e05f" stroke="#4d7d12" stroke-width="1.5"/>',
  visor: '<path d="M-14 6q14-9 28 0" stroke="#fff" stroke-width="5" fill="none"/><path d="M6 3q12 0 17 5l-12 1z" fill="#ffd35c"/>',
  bow: '<path d="M0 1l-11-7v13zM0 1l11-7v13z" fill="#fff" stroke="#b92b69" stroke-width="1.5"/><circle cy="1" r="3" fill="#ffd35c"/>',
  party: '<path d="M-9 3L2-21 11 2z" fill="#ffd35c"/><path d="M-5-5l11 5M-1-13l8 4" stroke="#12aebd" stroke-width="3"/><circle cx="2" cy="-22" r="3.5" fill="#ff5a4d"/>',
  cap: '<path d="M-15 5c0-14 30-14 30 0z" fill="#d8352f"/><path d="M5 5h20" stroke="#8f1d1a" stroke-width="4" stroke-linecap="round"/><path d="M-5-1h10" stroke="#fff" stroke-width="3"/>',
  badge: '<g transform="translate(6 25) scale(.85)"><rect x="-6" y="-4" width="12" height="8" rx="1" fill="#fff" stroke="#c9a565"/><path d="M-6-2h12" stroke="#ff5a4d" stroke-width="3"/></g>',
} as const

export type Hat = keyof typeof HATS
