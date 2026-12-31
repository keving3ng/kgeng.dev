import { STEPS, key, toCell } from './hexgrid.js';

const REACH = 3.6;
const SIXTH_TURN = Math.PI / 3;

export function mooringFor(coast, isLand, center) {
  let best = null;
  for (const tile of coast)
    for (let e = 0; e < STEPS.length; e++) {
      const x = tile.x + Math.cos(e * SIXTH_TURN) * REACH, z = tile.z + Math.sin(e * SIXTH_TURN) * REACH;
      const score = Math.abs(Math.cos(e * SIXTH_TURN)) + tile.x * 1e-3;
      if (best && score <= best.score) continue;
      const [q, r] = toCell(x + center.x, z + center.z);
      if (isLand(key(q, r)) || STEPS.some(([dq, dr]) => isLand(key(q + dq, r + dr)))) continue;
      best = { x, z, score };
    }
  return best;
}
