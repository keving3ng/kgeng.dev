const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric' });

export function dayLabel(first, d) {
  const [y, m, day] = first.split('-').map(Number);
  return DAY_FORMAT.format(new Date(y, m - 1, day + d, 12)).toLowerCase().replace('.', '');
}

export const countLabel = n => n + (n === 1 ? ' change shipped' : ' changes shipped');

export function openingHeadline(data) {
  const d = Math.max(0, data.days - 1);
  return { date: dayLabel(data.first, d), count: countLabel(data.ships.filter(([day]) => day === d).length) };
}
