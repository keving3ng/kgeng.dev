const GAP = 3;
const KEEP_BONUS = 0.15;
const OFF_LAND = 0.3, OVER_OTHER = 2.5, OVER_LANDMARK = 2.5, FAR_FROM_HOME = 0.9;
const ROWS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 3, -3], COLUMNS = [0, 0.25, -0.25, 0.5, -0.5];
const SAMPLES = [0.05, 0.25, 0.5, 0.75, 0.95];

export const boxAt = (x, bottom, w, h) => ({ left: x - w / 2, right: x + w / 2, top: bottom - h, bottom });
export const boxOf = points => ({ left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)), top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y)) });

const shared = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
export const touches = (a, b) => a.left < b.right + GAP && b.left < a.right + GAP && a.top < b.bottom + GAP && b.top < a.bottom + GAP;

function spotsFor({ w, h, centre, land, small }) {
  const middle = (land.left + land.right) / 2, level = (land.top + land.bottom + h) / 2;
  const around = [[middle, land.bottom + h + GAP], [middle, land.top - GAP], [land.right + w / 2 + GAP, level], [land.left - w / 2 - GAP, level]];
  const diagonals = [land.left - w / 4, land.right + w / 4].flatMap(x => [[x, land.bottom + h + GAP], [x, land.top - GAP]]);
  if (small) return [...around, ...diagonals];
  const step = h + GAP;
  const inside = ROWS.flatMap(row => COLUMNS.map(column => [centre.x + column * w, centre.y + h / 2 + row * step]));
  return [...inside, ...around];
}

export function placeLabel(label, { placed, landmarks, ownerAt, width, height }) {
  let best = null;
  spotsFor(label).forEach(([x, bottom], spot) => {
    const box = boxAt(x, bottom, label.w, label.h);
    if (box.left < 2 || box.right > width - 2 || box.top < 2 || box.bottom > height - 2) return;
    if (placed.some(other => touches(box, other))) return;
    const away = Math.hypot(x - label.centre.x, bottom - label.h / 2 - label.centre.y) / label.w;
    const hidden = landmarks.reduce((sum, other) => sum + shared(box, other), 0) / (label.w * label.h);
    const atLeast = OVER_LANDMARK * hidden + FAR_FROM_HOME * away - (label.spot === spot ? KEEP_BONUS : 0);
    if (best && atLeast >= best.score) return;
    const owners = SAMPLES.map(share => ownerAt(box.left + share * label.w, (box.top + box.bottom) / 2));
    const covering = owners.reduce((sum, owner) => sum + (owner === null ? (label.small ? 0 : OFF_LAND) : owner === label.id ? 0 : OVER_OTHER), 0) / SAMPLES.length;
    const score = atLeast + covering;
    if (!best || score < best.score) best = { spot, box, score, x, bottom };
  });
  return best;
}
