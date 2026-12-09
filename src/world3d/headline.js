// The header text for one replay day. Shared by the engine (mount.js) and the page (World.tsx): the page
// shows the opening header from the tile data before the 3D world has loaded, and the engine then writes
// the same strings, so the header is painted once, early (it is the page's largest text).

const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' }); // made once: it is slow to make

export function dayLabel(first, d) {
  const [y, m, day] = first.split('-').map(Number);
  return DAY_FORMAT.format(new Date(y, m - 1, day + d, 12)).toLowerCase().replace('.', '');
}

export const countLabel = n => n + ' changes shipped';

// The header the engine opens on: the last day, with every tile placed.
export function openingHeadline(data) {
  const d = Math.max(0, data.days - 1);
  return { date: dayLabel(data.first, d), count: countLabel(data.ships.filter(([day]) => day === d).length) };
}
