import { STEPS, key, toCell } from './hexgrid.js';

const REACH = 3.6;
const GLIDE = .08, BERTH_GAP = 5;
const SIXTH_TURN = Math.PI / 3;

export function mooringFor(coast, isLand, center, taken) {
  let best = null;
  for (const tile of coast)
    for (let e = 0; e < STEPS.length; e++) {
      const x = tile.x + Math.cos(e * SIXTH_TURN) * REACH, z = tile.z + Math.sin(e * SIXTH_TURN) * REACH;
      const score = Math.abs(Math.cos(e * SIXTH_TURN)) + tile.x * 1e-3;
      if (best && score <= best.score) continue;
      if (taken.some(boat => Math.hypot(boat.x - x, boat.z - z) < BERTH_GAP)) continue;
      const [q, r] = toCell(x + center.x, z + center.z);
      if (isLand(key(q, r)) || STEPS.some(([dq, dr]) => isLand(key(q + dq, r + dr)))) continue;
      best = { x, z, score };
    }
  return best;
}

export function sailTowards(berth, boat, isLandAt) {
  if (!boat) return berth;
  const next = { x: boat.x + (berth.x - boat.x) * GLIDE, z: boat.z + (berth.z - boat.z) * GLIDE };
  return isLandAt(next.x, next.z) ? berth : next;
}
