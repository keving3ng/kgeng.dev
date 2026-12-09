// Pointy-top hex grid, axial (q, r). Tile centres sit 2 units apart (inradius 1, circumradius 1.1547).
export const ROOT3 = Math.sqrt(3);
export const CIRCUM = 2 / ROOT3;
// index = edge number: 0 = +x, turning toward +z (see the model contact sheets)
export const STEPS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const key = (q, r) => q + ',' + r;
export const toWorld = (q, r) => [2 * q + r, ROOT3 * r];
export function toCell(x, z) { // nearest hex centre to a world point
  const r = z / ROOT3, q = (x - r) / 2;
  let rq = Math.round(q), rr = Math.round(r), rs = Math.round(-q - r);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs + q + r);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
}
export const neighbours = (q, r) => STEPS.map(([a, b]) => [q + a, r + b]);
export function edgeBetween(q, r, q2, r2) {
  for (let e = 0; e < 6; e++) if (q + STEPS[e][0] === q2 && r + STEPS[e][1] === r2) return e;
  return -1;
}
