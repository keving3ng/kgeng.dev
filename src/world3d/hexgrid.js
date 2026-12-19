export const ROOT3 = Math.sqrt(3);
export const CIRCUM = 2 / ROOT3;
export const STEPS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const key = (q, r) => q + ',' + r;
export const toWorld = (q, r) => [2 * q + r, ROOT3 * r];
export function toCell(x, z) {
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
