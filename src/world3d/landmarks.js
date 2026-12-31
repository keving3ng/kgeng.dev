import { CylinderGeometry, SphereGeometry } from 'three';

const RED = [1, 3], WHITE = [1, 0], WOOD = [2, 1], STONE = [6, 1], GOLD = [2, 3], ORANGE = [6, 2], SAIL = [5, 2], NET = [2, 0];

export function landmarkGeometries({ box, merge, cellUV }) {
  const paint = (geometry, cell, along = 0.2) => {
    const uv = geometry.attributes.uv, [u, v] = cellUV(...cell, along);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
    return geometry;
  };
  const block = (w, h, d, x, y, z, cell, taper = 0) => box(w, h, d, x, y, z, cell, cell, taper);
  const tube = (top, bottom, height, y, cell, sides = 10) => paint(new CylinderGeometry(top, bottom, height, sides).translate(0, y + height / 2, 0), cell);

  const net = merge([
    block(3.4, 0.03, 0.08, 0, 0.04, -0.95, WHITE),
    block(3.4, 0.03, 0.08, 0, 0.04, 0.95, WHITE),
    block(0.08, 0.03, 1.9, -1.7, 0.04, 0, WHITE),
    block(0.08, 0.03, 1.9, 1.7, 0.04, 0, WHITE),
    block(0.1, 1.25, 0.1, 0, 0, -1.1, WOOD),
    block(0.1, 1.25, 0.1, 0, 0, 1.1, WOOD),
    block(0.04, 0.5, 2.1, 0, 0.68, 0, NET),
    block(0.07, 0.08, 2.1, 0, 1.16, 0, WHITE),
  ]);
  const obelisk = merge([
    block(1.3, 0.25, 1.3, 0, 0, 0, STONE, 0.05),
    block(0.9, 0.25, 0.9, 0, 0.25, 0, STONE, 0.05),
    block(0.6, 2.8, 0.6, 0, 0.5, 0, WHITE, 0.1),
    block(0.4, 0.45, 0.4, 0, 3.3, 0, GOLD, 0.19),
  ]);
  const STANDING = 7;
  const stoneCircle = merge(Array.from({ length: STANDING }, (_, i) => {
    const turn = (i / STANDING) * Math.PI * 2;
    return block(0.34, 0.9 + 0.35 * (i % 3), 0.26, Math.cos(turn) * 0.75, 0, Math.sin(turn) * 0.75, STONE, 0.05);
  }));
  const STRIPES = 12;
  const envelope = Array.from({ length: STRIPES }, (_, i) =>
    paint(new SphereGeometry(1.25, 2, 10, (i / STRIPES) * Math.PI * 2, (Math.PI * 2) / STRIPES).scale(1, 1.15, 1).translate(0, 5.2, 0), i % 2 ? WHITE : RED));
  const balloon = merge([
    ...envelope,
    tube(0.62, 0.22, 0.7, 3.65, ORANGE),
    block(0.03, 0.75, 0.03, -0.2, 3, 0, WOOD),
    block(0.03, 0.75, 0.03, 0.2, 3, 0, WOOD),
    block(0.55, 0.45, 0.55, 0, 2.6, 0, WOOD),
    block(0.03, 2.6, 0.03, 0, 0, 0, SAIL),
  ]);
  const boat = merge([
    block(1.5, 0.3, 0.6, 0, 0, 0, WOOD, -0.08),
    block(0.06, 1.7, 0.06, 0.1, 0.3, 0, WOOD),
    block(0.95, 1.25, 0.04, -0.4, 0.5, 0, SAIL, 0.02),
    block(0.4, 0.8, 0.04, 0.42, 0.5, 0, RED, 0.02),
  ]);
  return { net, obelisk, stone_circle: stoneCircle, balloon, boat };
}
