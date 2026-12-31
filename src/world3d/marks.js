const EVERY = 500;
const ordinal = (n) => n + 'th change';

export function marksFor(ships, perDay, isPlain) {
  const marks = new Map();
  if (!ships.length) return marks;
  const busiest = perDay.indexOf(Math.max(...perDay));
  const balloon = ships.find(s => s.day === busiest && isPlain(s.i)) ?? ships.find(s => s.day === busiest);
  if (balloon) marks.set(balloon.i, { model: 'balloon', text: 'busiest day, ' + perDay[busiest] + ' shipped' });
  for (let n = EVERY; n <= ships.length; n += EVERY) marks.set(n - 1, { model: 'obelisk', text: ordinal(n) });
  marks.set(0, { model: 'stone_circle', text: 'first change' });
  return marks;
}
