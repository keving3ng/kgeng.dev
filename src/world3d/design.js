// Turns the plan (one cell per shipped change) into a designed world: terrain, regions, roads, a river and props.
// Everything here is deterministic. The 3D scene only reads the result.
import { ROOT3, STEPS, key, toWorld, edgeBetween } from "./hexgrid.js";

const DEG = Math.PI / 180;
const SEA_Y = -0.2;
export const faceEdge = (e) => (90 - 60 * e) * DEG; // rotation.y that turns a +z-facing building toward edge e
const edgeAngle = (e) => e * 60 * DEG; // direction of edge e in (x, z) plane

// ---- seeded randomness ----
function mulberry32(a) {
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const hashStr = (s) => {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
};
export const rngFor = (...parts) => mulberry32(hashStr(parts.join("|")));
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const range = (rng, a, b) => a + (b - a) * rng();

// ---- road and river piece tables: edges at rotation 0 (measured on the model sheets) ----
const BASE_EDGES = {
	A: [0, 3],
	B: [3, 5],
	C: [3, 4],
	D: [1, 3, 5],
	E: [0, 3, 5],
	F: [0, 1, 3],
	G: [2, 3, 4],
	H: [0, 2, 3, 4],
	I: [1, 2, 4, 5],
	J: [0, 1, 2, 3],
	K: [1, 2, 3, 4, 5],
	L: [0, 1, 2, 3, 4, 5],
	M: [3],
};
const maskOf = (edges) => edges.reduce((m, e) => m | (1 << e), 0);
const rotMask = (mask, k) => {
	let out = 0;
	for (let e = 0; e < 6; e++)
		if ((mask >> e) & 1) out |= 1 << ((e - k + 6) % 6);
	return out;
};
function buildPieceTable(prefix, letters) {
	const table = new Map();
	for (const L of letters)
		for (let k = 0; k < 6; k++) {
			const m = rotMask(maskOf(BASE_EDGES[L]), k);
			if (!table.has(m)) table.set(m, { model: prefix + L, rot: k * 60 * DEG });
		}
	return table;
}
const ROAD_TABLE = buildPieceTable("hex_road_", "ABCDEFGHIJKLM");
const RIVER_TABLE = buildPieceTable("hex_river_", "ABCDEFGHIJKL");
export const roadPiece = (mask) => ROAD_TABLE.get(mask) || null;
export const riverPiece = (mask) => RIVER_TABLE.get(mask) || null;
export function crossingPiece(riverMask, roadMask) {
	// river along edges 0+3 rotated, a road across it
	for (const [model, roadEdges] of [
		["hex_river_crossing_A", [1, 4]],
		["hex_river_crossing_B", [2, 5]],
	])
		for (let k = 0; k < 6; k++) {
			if (
				rotMask(maskOf([0, 3]), k) === riverMask &&
				rotMask(maskOf(roadEdges), k) === roadMask
			)
				return { model, rot: k * 60 * DEG };
		}
	return null;
}

// ---- helpers for props ----
const P = (m, x = 0, z = 0, o = {}) => ({
	m,
	x,
	z,
	rot: o.rot ?? 0,
	s: o.s ?? 1,
	y: o.y ?? 0,
	sy: o.sy ?? 1,
	lx: o.lx ?? 1,
	tint: o.tint ?? null,
	spin: o.spin ?? 0,
	smoke: o.smoke ?? null,
});
const ring = (n, r, a0 = 0) =>
	Array.from({ length: n }, (_, i) => [
		Math.cos(a0 + (i * 2 * Math.PI) / n) * r,
		Math.sin(a0 + (i * 2 * Math.PI) / n) * r,
	]);
const sixth = (rng) => Math.floor(rng() * 6) * 60 * DEG;
const shade = (rng, base, v = 0.1) =>
	base.map((c) => c * (1 + (rng() - 0.5) * 2 * v));
const srgb = (hex) => {
	const n = parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
		Math.pow(v / 255, 2.2),
	);
};
const hexDist = (a, b) => {
	const dq = a.q - b.q,
		dr = a.r - b.r;
	return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
};
const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ground colours, as sRGB hex: each region has its own value and hue so the overview reads at a glance
export const GROUND = {
	workbench: "#4a8044", // dark pine floor
	workbenchClearing: "#6f9650",
	workbenchYard: "#8c7a52",
	bullpen: "#9aa65c", // outskirts
	bullpenTown: "#b39b6f", // warm cobble and earth
	bullpenHill: "#a69c86",
	homeLow: "#77876a",
	homeMid: "#a1a29a",
	homeHigh: "#cdd0d3",
	vivi: "#5db88a", // fresh, wet lakeside
	viviBed: "#7fb89a",
	kgengWheat: "#d3ac45",
	kgengYoung: "#98b84c",
	kgengFurrow: "#9a7348",
	kgengYard: "#b79c5c",
	overpour: "#bc9a60",
	matchamap: "#88ba62",
	sand: "#d2c086",
};
const SMALL_GROUND = {
	"icloud-mover": "#a5aa9c",
	"vball-tracker": "#d4c187",
	kwant: "#8d958f",
	kegrun: "#8fa85e",
	"keg-discord": "#a8a35f",
	vivoot: "#d0c78d",
	kegclaude: "#8e9a9e",
	"partiful-api": "#c4a45e",
	claudespace: "#9aa7a0",
	"keg-watch": "#a3a07a",
	"tv-but-better": "#b59a7c",
};
const SKIRT_EARTH = srgb("#7a5a3c");
const SKIRT_ROCK = srgb("#74726e");

export function buildWorld(plan, ships, names) {
	const cells = new Map(); // key -> cell
	const lakeKeys = new Set(plan.lake.map(([q, r]) => key(q, r)));
	// a place with fewer tiles than this is drawn as a small camp instead of its designed look
	const MIN_DESIGNED = 6;
	const sizeOf = names.map(() => 0);
	for (const s of ships) sizeOf[s.p]++;
	const NAME = (n) => {
		const p = names.indexOf(n);
		return p >= 0 && sizeOf[p] >= MIN_DESIGNED ? p : -1;
	};
	const P_WORK = NAME("workbench"),
		P_BULL = NAME("bullpen"),
		P_HOME = NAME("unnamed"),
		P_VIVI = NAME("vivisualizer"),
		P_KG = NAME("kgeng-dev"),
		P_OVER = NAME("overpour"),
		P_TEA = NAME("matchamap");
	const DESIGNED = new Set([P_WORK, P_BULL, P_HOME, P_VIVI, P_KG, P_OVER, P_TEA]);

	plan.cells.forEach(([q, r], i) => {
		const [x, z] = toWorld(q, r);
		cells.set(key(q, r), {
			i,
			q,
			r,
			x,
			z,
			p: ships[i].p,
			key: key(q, r),
			nb: [],
		});
	});
	// recentre on the middle of the land so the camera pivots there
	let cx = 0,
		cz = 0;
	for (const c of cells.values()) {
		cx += c.x;
		cz += c.z;
	}
	cx /= cells.size;
	cz /= cells.size;
	for (const c of cells.values()) {
		c.x -= cx;
		c.z -= cz;
	}
	const lake = plan.lake.map(([q, r]) => {
		const [x, z] = toWorld(q, r);
		return { q, r, x: x - cx, z: z - cz, key: key(q, r) };
	});
	const lakeC = {
		x: lake.reduce((a, l) => a + l.x, 0) / lake.length,
		z: lake.reduce((a, l) => a + l.z, 0) / lake.length,
	};
	for (const c of cells.values())
		c.nb = STEPS.map(([a, b]) => cells.get(key(c.q + a, c.r + b)) || null);
	const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

	// ---------- the lake: the water that fills the middle of vivisualizer ----------
	// the 22 vivisualizer tiles nearest the open water are shallow-water tiles (real tiles, under a clear layer of lake)
	const viviCells = [...cells.values()].filter((c) => c.p === P_VIVI);
	const interior = (c) =>
		c.nb.every(
			(n, e) => n || lakeKeys.has(key(c.q + STEPS[e][0], c.r + STEPS[e][1])),
		);
	const shallowList = viviCells
		.filter(interior)
		.sort((a, b) => dist(a, lakeC) - dist(b, lakeC))
		.slice(0, 22);
	const shallowKeys = new Set(shallowList.map((c) => c.key));
	const isWaterKey = (k) => lakeKeys.has(k) || shallowKeys.has(k);
	// islets: shallow tiles ringed entirely by water become small islands
	const islets = [];
	for (const c of shallowList) {
		if (islets.length >= 3) break;
		const surrounded = STEPS.every(([a, b]) =>
			isWaterKey(key(c.q + a, c.r + b)),
		);
		if (surrounded && islets.every((o) => dist(o, c) >= 3.4)) islets.push(c);
	}
	for (const c of islets) shallowKeys.delete(c.key);
	for (const c of shallowList) c.shallow = shallowKeys.has(c.key);
	for (const c of islets) c.islet = true;

	for (const c of cells.values()) {
		c.lakeNb = STEPS.map(([a, b]) => isWaterKey(key(c.q + a, c.r + b)));
		c.sea = STEPS.map(
			([a, b], e) => !c.nb[e] && !isWaterKey(key(c.q + a, c.r + b)),
		); // edge faces open sea
		c.coast = c.sea.some(Boolean);
		c.lakeside = !c.shallow && c.lakeNb.some(Boolean);
	}
	const regions = names.map((name, p) => ({
		p,
		name,
		cells: [...cells.values()].filter((c) => c.p === p),
	}));
	for (const R of regions) {
		R.cx = R.cells.reduce((a, c) => a + c.x, 0) / R.cells.length;
		R.cz = R.cells.reduce((a, c) => a + c.z, 0) / R.cells.length;
		// depth: how many steps from the region's edge (another place or water)
		const depth = new Map();
		let frontier = R.cells.filter(
			(c) => c.nb.some((n) => !n || n.p !== R.p) || c.lakeNb.some(Boolean),
		);
		frontier.forEach((c) => depth.set(c.key, 0));
		while (frontier.length) {
			const next = [];
			for (const c of frontier)
				for (const n of c.nb)
					if (n && n.p === R.p && !depth.has(n.key)) {
						depth.set(n.key, depth.get(c.key) + 1);
						next.push(n);
					}
			frontier = next;
		}
		for (const c of R.cells) c.depth = depth.get(c.key) ?? 0;
	}
	const taken = new Set(); // cells with a designed role
	for (const c of cells.values()) if (c.shallow || c.islet) taken.add(c.key);
	function spread(list, count, minGap, score) {
		const out = [];
		const sorted = [...list]
			.filter((c) => !taken.has(c.key))
			.sort((a, b) => score(b) - score(a));
		for (const c of sorted) {
			if (out.length >= count) break;
			if (out.every((o) => dist(o, c) >= minGap)) {
				out.push(c);
				taken.add(c.key);
			}
		}
		return out;
	}
	const role = new Map(); // key -> role name
	const setRole = (list, name) => list.forEach((c) => role.set(c.key, name));
	const R = (p) => regions[p];
	const cellsOf = (p) => (p >= 0 ? regions[p].cells : []);
	for (const c of islets) role.set(c.key, "islet");

	// ---------- region roles ----------
	// workbench: lumber mills deep in the woods, lodges at the edge, a few camps
	if (P_WORK >= 0) {
		const f = R(P_WORK).cells;
		setRole(
			spread(f, 3, 7, (c) => c.depth * 2 - dist(c, R(P_WORK)) * 0.15),
			"mill",
		);
		setRole(
			spread(
				f,
				2,
				6,
				(c) => (c.depth === 1 ? 3 : 0) - Math.abs(c.z - R(P_WORK).cz) * 0.05,
			),
			"lodge",
		);
		setRole(
			spread(f, 3, 5, (c) => c.depth * 0.6 + (c.lakeside ? 1 : 0)),
			"camp",
		);
		setRole(
			spread(f, 6, 3, (c) => c.depth * 0.5 + Math.sin(c.x * 3.7 + c.z * 1.3)),
			"clearing",
		);
	}
	// bullpen: a castle on its hill, a walled arc around it, church, markets, barracks, plaza, harbour
	// without a designed bullpen the castle is a far-away stand-in that no tile is near
	const NO_CASTLE = { q: 1e6, r: 1e6, x: 1e6, z: 1e6, key: "none", nb: [] };
	let castle = NO_CASTLE;
	const wallRing = [];
	if (P_BULL >= 0) {
		const b = R(P_BULL).cells;
		const mid = (c) => -Math.abs(c.x - R(P_BULL).cx) * 0.4 + c.depth * 1.2;
		castle = spread(
			b,
			1,
			99,
			(c) => -c.z * 2 + mid(c) * 1.2 - (c.depth === 0 ? 8 : 0),
		)[0];
		role.set(castle.key, "castle");
		// wall: every bullpen tile exactly three steps from the castle forms an arc around it
		for (const c of b)
			if (!taken.has(c.key) && hexDist(c, castle) === 3) {
				wallRing.push(c);
				taken.add(c.key);
				role.set(c.key, "wall");
			}
		setRole(
			spread(
				b,
				1,
				3,
				(c) =>
					-dist(c, castle) +
					(c.depth > 0 ? 3 : 0) +
					(hexDist(c, castle) <= 2 ? 4 : 0),
			),
			"church",
		);
		setRole(
			spread(
				b,
				2,
				3.5,
				(c) =>
					-Math.abs(dist(c, castle) - 4.2) + (hexDist(c, castle) <= 2 ? 3 : 0),
			),
			"market",
		);
		setRole(
			spread(
				b,
				1,
				4,
				(c) =>
					-dist(c, castle) * 0.25 +
					(hexDist(c, castle) <= 2 ? 2 : 0) -
					Math.abs(c.x - castle.x) * 0.1,
			),
			"barracks",
		);
		setRole(
			spread(
				b,
				2,
				3,
				(c) => (hexDist(c, castle) <= 2 ? 3 : 0) - dist(c, castle) * 0.3,
			),
			"plaza",
		);
		setRole(
			spread(b, 2, 4, (c) => (c.coast ? 3 : 0) + c.z * 0.1),
			"harbour",
		);
		setRole(
			spread(
				b,
				4,
				3,
				(c) =>
					(hexDist(c, castle) > 3 ? 1 : 0) + Math.sin(c.x * 2.1 + c.z) * 0.6,
			),
			"orchard",
		);
	}
	// wall links: for each ring tile, which edges lead to the next ring tiles
	const ringKeys = new Set(wallRing.map((c) => c.key));
	for (const c of wallRing)
		c.wallLinks = [0, 1, 2, 3, 4, 5].filter(
			(e) => c.nb[e] && ringKeys.has(c.nb[e].key),
		);
	// two gates: the straight stretches furthest to the south and furthest from that one
	const straights = wallRing.filter(
		(c) =>
			c.wallLinks.length === 2 && (c.wallLinks[1] - c.wallLinks[0]) % 6 === 3,
	);
	const gates = [];
	if (straights.length) {
		straights.sort((a, b) => b.z - a.z);
		gates.push(straights[0]);
		const other = straights
			.filter((c) => dist(c, gates[0]) >= 3.5)
			.sort((a, b) => dist(b, gates[0]) - dist(a, gates[0]));
		if (other.length) gates.push(other[0]);
	}
	for (const g of gates) g.gate = true;
	// unnamed land: one mountain range with passes, mines, a smithy and watchtowers
	let ridge = null;
	if (P_HOME >= 0) {
		const h = R(P_HOME).cells;
		let best = 0,
			A = h[0],
			B = h[1];
		for (const a of h)
			for (const b of h) {
				const d = dist(a, b);
				if (d > best) {
					best = d;
					A = a;
					B = b;
				}
			}
		// bend the spine through the middle of the region so it is a crescent, not a ruler line
		const mid = {
			x: (A.x + B.x) / 2 + (B.z - A.z) * 0.12,
			z: (A.z + B.z) / 2 - (B.x - A.x) * 0.12,
		};
		ridge = { A, B, mid };
		const segDist = (c, P0, P1) => {
			const vx = P1.x - P0.x,
				vz = P1.z - P0.z,
				t = clamp01(
					((c.x - P0.x) * vx + (c.z - P0.z) * vz) / (vx * vx + vz * vz),
				);
			return [Math.hypot(c.x - (P0.x + vx * t), c.z - (P0.z + vz * t)), t];
		};
		for (const c of h) {
			const [d1, t1] = segDist(c, A, mid),
				[d2, t2] = segDist(c, mid, B);
			const d = Math.min(d1, d2),
				t = d1 <= d2 ? t1 * 0.5 : 0.5 + t2 * 0.5;
			const wob = Math.sin(c.x * 1.7 + c.z * 0.9) * 0.35;
			const along = 0.5 + 0.5 * Math.abs(Math.sin(t * Math.PI * 2.4 + 0.5));
			c.peak = clamp01(1 - (d + wob) / 4.6) * (0.5 + 0.5 * along);
		}
		setRole(
			spread(
				h,
				2,
				4.5,
				(c) =>
					(c.peak > 0.15 && c.peak < 0.5 ? 3 : 0) -
					dist(c, R(P_HOME)) * 0.05 +
					(c.coast ? 0 : 1),
			),
			"mine",
		);
		setRole(
			spread(
				h,
				1,
				4,
				(c) => (c.peak < 0.35 ? 2 : 0) + (c.coast ? 0 : 1) + c.depth * 0.2,
			),
			"smithy",
		);
		setRole(
			spread(
				h,
				3,
				5,
				(c) => (c.peak < 0.3 ? 2 : 0) + (c.coast ? 1.5 : 0) - c.peak * 3,
			),
			"watch",
		);
	}
	// vivisualizer: a watermill and huts on the shore, jetties, reed beds
	if (P_VIVI >= 0) {
		const v = R(P_VIVI).cells.filter((c) => !c.shallow && !c.islet);
		setRole(
			spread(
				v,
				1,
				99,
				(c) => (c.lakeside ? 5 : 0) - dist(c, lakeC) * 0.3 + c.x * 0.1,
			),
			"watermill",
		);
		setRole(
			spread(v, 3, 3, (c) => (c.lakeside ? 3 : 0) + Math.sin(c.z * 3)),
			"hut",
		);
		setRole(
			spread(v, 2, 3.5, (c) => (c.lakeside ? 2.5 : 0) + Math.cos(c.x * 2.1)),
			"jetty",
		);
		setRole(
			spread(v, 5, 2.4, (c) => (c.lakeside ? 2 : 0) + Math.cos(c.x * 2.7)),
			"reeds",
		);
	}
	// kgeng-dev: windmills among fields
	if (P_KG >= 0) {
		const k = R(P_KG).cells;
		setRole(
			spread(k, 2, 4, (c) => c.depth * 2 - dist(c, R(P_KG)) * 0.1),
			"windmill",
		);
		setRole(
			spread(k, 1, 3, (c) => c.depth + (c.coast ? 0 : 1)),
			"barn",
		);
		setRole(
			spread(k, 2, 3, (c) => Math.sin(c.x * 4.1 + c.z * 2.9)),
			"orchard",
		);
	}
	// overpour: tavern village; matchamap: terraces with a tea house
	setRole(
		spread(cellsOf(P_OVER), 1, 99, (c) => c.depth * 2 + (c.coast ? 0 : 1)),
		"tavern",
	);
	setRole(
		spread(cellsOf(P_TEA), 1, 99, (c) => c.depth * 2 - dist(c, R(P_TEA)) * 0.2),
		"teahouse",
	);

	// distance in tiles to the nearest designed landmark of the same region: props thin out with distance from them
	const LANDMARKS = new Set([
		"castle",
		"church",
		"market",
		"barracks",
		"plaza",
		"mine",
		"smithy",
		"watch",
		"watermill",
		"hut",
		"jetty",
		"windmill",
		"barn",
		"tavern",
		"teahouse",
		"mill",
		"lodge",
		"camp",
		"harbour",
		"islet",
	]);
	for (const c of cells.values()) {
		let best = 9;
		for (const o of cells.values())
			if (o.p === c.p && LANDMARKS.has(role.get(o.key)))
				best = Math.min(best, hexDist(c, o));
		c.heroD = best;
	}

	// ---------- elevation ----------
	const noise = (x, z) =>
		Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27 - 0.4) * 0.5 +
		Math.sin(x * 0.13 - z * 0.19 + 2.1) * 0.5;
	function baseElev(c) {
		const n = noise(c.x, c.z),
			rim = c.coast ? 0.55 : 1;
		if (c.shallow) return -0.5;
		switch (c.p) {
			case P_HOME:
				return (
					(0.28 + 2.1 * (c.peak ?? 0)) *
					(c.coast && (c.peak ?? 0) < 0.3 ? 0.7 : 1)
				);
			case P_WORK:
				return Math.max(0, 0.12 + 0.1 * c.depth + 0.3 * n) * rim;
			case P_BULL:
				if (role.get(c.key) === "castle") return 0.62;
				if (role.get(c.key) === "wall") return 0.26;
				return hexDist(c, castle) <= 2 ? 0.24 : 0.16;
			case P_VIVI:
				return c.islet
					? 0.1
					: c.lakeside
						? 0.08
						: 0.14 + 0.05 * c.depth + 0.05 * n;
			case P_KG:
				return 0.14 + 0.05 * n;
			case P_TEA:
				return 0.3 + 0.12 * (c.z < R(P_TEA).cz ? 1 : 0);
			case P_OVER:
				return 0.16;
			default:
				return 0.12 + 0.05 * n;
		}
	}
	for (const c of cells.values())
		c.elev = Math.round(Math.max(c.shallow ? -1 : 0, baseElev(c)) * 8) / 8;
	for (const n of castle.nb)
		if (n && n.p === P_BULL && role.get(n.key) !== "wall")
			n.elev = Math.max(n.elev, 0.38);

	// ---------- river: from the lake to the sea, bending through gentle land ----------
	const passable = (c) =>
		c.p !== P_HOME &&
		c.p !== P_WORK &&
		!c.shallow &&
		!c.islet &&
		role.get(c.key) !== "castle" &&
		role.get(c.key) !== "wall" &&
		hexDist(c, castle) > 3;
	function dijkstra(starts, goal, costOf) {
		const best = new Map(),
			prev = new Map(),
			open = [];
		for (const s of starts) {
			best.set(s.key, 0);
			open.push([0, s]);
		}
		while (open.length) {
			open.sort((a, b) => a[0] - b[0]);
			const [d, c] = open.shift();
			if (d > best.get(c.key)) continue;
			if (goal(c)) {
				const path = [c];
				while (prev.has(path[0].key)) path.unshift(prev.get(path[0].key));
				return path;
			}
			for (const n of c.nb) {
				if (!n) continue;
				const w = costOf(n, c);
				if (w == null) continue;
				const nd = d + w;
				if (nd < (best.get(n.key) ?? 1e9)) {
					best.set(n.key, nd);
					prev.set(n.key, c);
					open.push([nd, n]);
				}
			}
		}
		return null;
	}
	const wobble = (c) => 0.55 + 0.9 * rngFor("river", c.key)(); // meanders: every tile is a little cheaper or dearer
	const riverStart = [...cells.values()].filter(
		(c) =>
			c.lakeside &&
			c.p === P_VIVI &&
			passable(c) &&
			c.nb.filter(Boolean).length >= 5,
	);
	const riverPath =
		dijkstra(
			riverStart,
			(c) => c.coast && !c.lakeside && passable(c) && c.z > lakeC.z,
			(n, c) =>
				passable(n) &&
				!role.get(n.key)?.match(/^(windmill|barn|watermill|hut|jetty)$/)
					? (n.p === P_VIVI
							? 1
							: n.p === P_KG
								? 1.2
								: n.p === P_BULL
									? 1.2
									: 3) * wobble(n)
					: null,
		) || [];
	// a river must have both ends: the first tile touches the lake, the last the sea
	const riverKeys = new Set();
	riverPath.forEach((c, i) => {
		const mask = new Set();
		const before = riverPath[i - 1],
			after = riverPath[i + 1];
		if (before) mask.add(edgeBetween(c.q, c.r, before.q, before.r));
		else mask.add(c.lakeNb.findIndex(Boolean));
		if (after) mask.add(edgeBetween(c.q, c.r, after.q, after.r));
		else mask.add(c.sea.findIndex(Boolean));
		c.river = maskOf([...mask].filter((e) => e >= 0));
		role.set(c.key, "river");
	});
	const goodRiver =
		riverPath.length > 3 && riverPath.every((c) => riverPiece(c.river));
	if (goodRiver) {
		for (const c of riverPath) {
			riverKeys.add(c.key);
			c.elev = 0; // water sits at sea level; the banks around it are higher
		}
		for (const c of riverPath)
			for (const n of c.nb)
				if (n && !riverKeys.has(n.key) && !n.shallow)
					n.elev = Math.max(n.elev, 0.2);
		riverPath[riverPath.length - 1].mouth = true;
	} else
		for (const c of riverPath) {
			c.river = 0;
			role.delete(c.key);
		}
	const riverUsed = goodRiver ? riverPath : [];

	// ---------- roads between places ----------
	const hubOf = (name) =>
		[...cells.values()].filter((c) => role.get(c.key) === name);
	const castleCell = castle;
	const hubs = [];
	const addHubs = (cs) => cs.forEach((c) => hubs.push({ c }));
	addHubs(hubOf("church"));
	addHubs(hubOf("tavern"));
	addHubs(hubOf("mill").slice(0, 2));
	addHubs(hubOf("lodge").slice(0, 1));
	addHubs(hubOf("mine").slice(0, 1));
	addHubs(hubOf("windmill"));
	addHubs(hubOf("watermill"));
	addHubs(hubOf("teahouse"));
	addHubs(hubOf("smithy"));
	addHubs(hubOf("barn"));
	addHubs(hubOf("harbour").slice(0, 1));
	addHubs(gates);
	for (let p = 0; p < names.length; p++) {
		if (DESIGNED.has(p)) continue;
		const cs = R(p).cells;
		if (cs.length >= 2) {
			const mid = cs.reduce((a, c) =>
				dist(c, { x: R(p).cx, z: R(p).cz }) <
				dist(a, { x: R(p).cx, z: R(p).cz })
					? c
					: a,
			);
			hubs.push({ c: mid });
		}
	}
	const roadCost = (n) => {
		if (riverKeys.has(n.key)) return null;
		const rl = role.get(n.key);
		if (rl === "castle" || n.shallow || n.islet) return null;
		if (rl === "wall") return n.gate ? 1 : null;
		if (n.p === P_HOME)
			return rl === "mine" || rl === "smithy" ? 2 : 5 + 3 * (n.peak ?? 0);
		if (n.p === P_WORK)
			return rl === "mill" ||
				rl === "lodge" ||
				rl === "clearing" ||
				rl === "camp"
				? 1.5
				: 3.2;
		if (n.p === P_KG) return 1.5;
		if (n.p === P_TEA) return 2;
		return 1;
	};
	// the roads grow out of the castle; with no castle they grow out of the first place
	const rootCell = castleCell === NO_CASTLE ? (hubs[0]?.c ?? null) : castleCell;
	const network = new Set(rootCell ? [rootCell.key] : []);
	const roadCells = new Map();
	if (rootCell) roadCells.set(rootCell.key, rootCell);
	if (rootCell) hubs.sort((a, b) => dist(a.c, rootCell) - dist(b.c, rootCell));
	for (const h of rootCell ? hubs : []) {
		if (network.has(h.c.key)) continue;
		const path = dijkstra([h.c], (c) => network.has(c.key), roadCost);
		if (!path) continue;
		for (const c of path) {
			network.add(c.key);
			roadCells.set(c.key, c);
		}
	}
	const roadLinks = new Map([...roadCells.keys()].map((k) => [k, new Set()]));
	for (const c of roadCells.values())
		for (let e = 0; e < 6; e++) {
			const n = c.nb[e];
			if (n && roadCells.has(n.key)) roadLinks.get(c.key).add(e);
		}
	for (const c of roadCells.values()) c.roadEdges = roadLinks.get(c.key);
	for (const c of roadCells.values()) {
		c.isRoad = true;
		c.elev = Math.min(c.elev, c.p === P_HOME ? 0.5 : 0.3);
	}
	for (let pass = 0; pass < 3; pass++)
		for (const c of roadCells.values())
			for (const e of c.roadEdges) {
				const n = c.nb[e];
				if (Math.abs(c.elev - n.elev) > 0.25) {
					const m = (c.elev + n.elev) / 2;
					c.elev = n.elev = Math.round(m * 8) / 8;
				}
			}
	for (const c of wallRing) c.elev = 0.26;

	// ---------- tile props ----------
	const tiles = ships.map(() => null);
	const treeCol = (rng, k = 0.12) => shade(rng, [1.1, 1.22, 1.0], k);
	const facing = (c, rng) => {
		if (c.roadEdges && c.roadEdges.size) return faceEdge([...c.roadEdges][0]);
		const open = c.sea.map((s, e) => (s ? e : -1)).filter((e) => e >= 0);
		return open.length ? faceEdge(open[0]) : faceEdge(Math.floor(rng() * 6));
	};
	const homes =
		(rng, rot, roofs = ["red", "yellow", "green", "blue"]) =>
		(ox, oz, o = {}) => {
			const model = "building_home_" + pick(rng, "AB") + "_" + pick(rng, roofs);
			return P(model, ox, oz, {
				rot: rot + range(rng, -0.25, 0.25),
				s: o.s ?? 0.9,
				smoke: o.noSmoke
					? null
					: model.includes("_A_")
						? [0.2, 0.9, -0.22]
						: [0.3, 1.18, -0.1],
			});
		};
	const stone = (rng, s = 1.6) =>
		P(
			"rock_single_" + pick(rng, "ABCDE"),
			range(rng, -0.6, 0.6),
			range(rng, -0.6, 0.6),
			{
				s,
				rot: rng() * 6,
			},
		);

	function forestProps(c, rng) {
		const pine = rng() < 0.8;
		const grove = pine
			? ["trees_A_large", "trees_A_large", "trees_A_medium"]
			: ["trees_B_large", "trees_B_medium"];
		const t = rng();
		const out = [];
		const quietBias = c.heroD <= 1 ? 0.45 : c.heroD >= 3 ? 0 : 0.12; // clearings sit around the buildings
		if (t < quietBias) {
			// open meadow: one lone tree, a rock or two
			out.push(
				P(
					pick(rng, ["tree_single_A", "tree_single_B"]),
					range(rng, -0.5, 0.5),
					range(rng, -0.5, 0.5),
					{ s: range(rng, 1.1, 1.4), tint: treeCol(rng) },
				),
			);
			if (rng() < 0.7) out.push(stone(rng, 1.8));
			return out;
		}
		const u = rng();
		if (u < 0.5)
			out.push(
				P(pick(rng, grove), 0, 0, {
					rot: sixth(rng),
					tint: treeCol(rng),
					s: range(rng, 1.0, 1.12),
				}),
			);
		else if (u < 0.72) {
			out.push(
				P(
					pine ? "trees_A_medium" : "trees_B_medium",
					range(rng, -0.1, 0.1),
					range(rng, -0.1, 0.1),
					{ rot: sixth(rng), tint: treeCol(rng), s: 1.1 },
				),
			);
			out.push(
				P("tree_single_A", range(rng, 0.4, 0.7), range(rng, -0.6, 0.6), {
					s: 1.4,
					tint: treeCol(rng),
				}),
			);
		} else if (u < 0.88) {
			out.push(
				P(
					pick(rng, ["hills_A_trees", "hills_B_trees", "hills_C_trees"]),
					0,
					0,
					{ rot: sixth(rng), tint: [0.62, 0.86, 0.62], s: 1.05 },
				),
			);
			c.elev += 0.12;
		} else {
			for (const [x, z] of ring(3, 0.55, rng() * 6))
				out.push(
					P(pick(rng, ["tree_single_A", "tree_single_B"]), x, z, {
						rot: rng() * 6,
						s: range(rng, 1.3, 1.7),
						tint: treeCol(rng),
					}),
				);
			out.push(stone(rng, 1.7));
		}
		return out;
	}

	function roadSideProps(c, rng, rl) {
		const used = [...(c.roadEdges || [])];
		const out = [];
		const free = [];
		for (let e = 0; e < 6; e++) {
			const a = edgeAngle(e) + 30 * DEG;
			const d = Math.min(
				...used.map((u) => {
					let da = Math.abs(
						((((a - edgeAngle(u)) % (2 * Math.PI)) + 3 * Math.PI) %
							(2 * Math.PI)) -
							Math.PI,
					);
					return da;
				}),
			);
			if (d > 38 * DEG) free.push(a);
		}
		const place = (m, o = {}) => {
			if (!free.length) return;
			const a = free.splice(Math.floor(rng() * free.length), 1)[0];
			const r = o.r ?? 0.66;
			out.push(
				P(m, Math.cos(a) * r, Math.sin(a) * r, {
					rot: rng() * 6,
					s: o.s ?? 1,
					tint: o.tint,
					smoke: o.smoke,
				}),
			);
		};
		if (c.p === P_BULL) {
			if (hexDist(c, castle) <= 4 || rng() < 0.5) {
				const m = pick(rng, [
					"building_home_A_red",
					"building_home_B_yellow",
					"building_home_A_yellow",
					"building_home_B_red",
				]);
				place(m, {
					s: 0.85,
					r: 0.62,
					smoke: m.includes("_A_") ? [0.2, 0.9, -0.22] : [0.3, 1.18, -0.1],
				});
			}
			if (rng() < 0.4)
				place(pick(rng, ["barrel", "crate_B_big", "sack"]), { s: 1.5, r: 0.7 });
			return out;
		}
		if (c.p === P_WORK) {
			if (rng() < 0.7) place("tree_single_A", { s: 1.4 });
			if (rng() < 0.5) place("tree_single_B", { s: 1.3 });
			if (rng() < 0.35) place("rock_single_B", { s: 1.5, r: 0.7 });
			return out;
		}
		if (c.p === P_HOME) {
			if (rng() < 0.7)
				place("rock_single_" + pick(rng, "ABCDE"), { s: 2.2, r: 0.65 });
			if (rng() < 0.4) place("tree_single_A", { s: 1.3 });
			return out;
		}
		if (rng() < 0.7)
			place(pick(rng, ["tree_single_B", "tree_single_A", "rock_single_C"]), {
				s: 1.3,
			});
		return out;
	}

	function townProps(c, rng, rl) {
		const out = [],
			rot = facing(c, rng);
		const inner = hexDist(c, castle) <= 2;
		switch (rl) {
			case "castle":
				out.push(
					P("building_castle_red", 0, -0.02, {
						rot: faceEdge(1 + Math.floor(rng() * 2)),
						s: 1.55,
					}),
				);
				out.push(P("flag_red", 0.8, 0.7, { s: 2.4 }));
				out.push(P("barrel", -0.8, 0.8, { s: 1.6 }));
				return out;
			case "church":
				out.push(P("building_church_red", 0, -0.05, { rot, s: 1.6 }));
				out.push(P("tree_single_B", -0.75, 0.55, { s: 1.3 }));
				out.push(P("tree_single_B", 0.78, 0.5, { s: 1.2 }));
				return out;
			case "market":
				out.push(
					P("building_market_" + (rng() < 0.5 ? "red" : "yellow"), 0, -0.05, {
						rot,
						s: 1.3,
					}),
				);
				out.push(P("tent", -0.66, 0.62, { s: 1.5, rot: 0.4 }));
				out.push(P("crate_long_B", 0.62, 0.66, { s: 1.5, rot: 0.2 }));
				out.push(P("barrel", 0.7, -0.55, { s: 1.5 }));
				return out;
			case "barracks":
				out.push(P("building_barracks_red", 0, 0, { rot, s: 1.0 }));
				out.push(P("weaponrack", 0.75, 0.55, { s: 1.9, rot: 0.4 }));
				out.push(P("target", -0.72, 0.55, { s: 1.9, rot: 0.3 }));
				return out;
			case "plaza":
				out.push(P("building_well_yellow", 0, 0, { s: 1.7 }));
				out.push(P("tent", -0.6, 0.5, { s: 1.4, rot: 0.5 }));
				out.push(P("crate_B_big", 0.55, 0.5, { s: 1.6, rot: 0.6 }));
				out.push(P("barrel", 0.6, -0.5, { s: 1.5 }));
				out.push(P("sack", -0.55, -0.5, { s: 2 }));
				return out;
			case "harbour":
				out.push(P("crate_A_big", -0.5, 0.3, { s: 1.7 }));
				out.push(P("crate_B_big", -0.2, 0.55, { s: 1.6, rot: 0.8 }));
				out.push(P("barrel", 0.35, 0.4, { s: 1.7 }));
				out.push(P("pallet", 0.1, -0.1, { s: 2, rot: 0.5 }));
				out.push(P("crate_long_A", -0.45, -0.5, { s: 1.7, rot: 1.4 }));
				out.push(
					P("building_home_B_yellow", 0.0, -0.62, {
						rot: faceEdge(1),
						s: 0.85,
						smoke: [0.3, 1.18, -0.1],
					}),
				);
				return out;
			case "orchard":
				for (const [x, z] of [...ring(4, 0.55, rng() * 6), [0, 0]])
					out.push(
						P("tree_single_B", x, z, {
							s: range(rng, 1.2, 1.5),
							tint: [1.05, 1.0, 0.8],
							rot: rng() * 6,
						}),
					);
				return out;
			case "wall":
				return wallProps(c);
			default: {
				const h = homes(rng, rot);
				const t = rng();
				if (inner) {
					// inside the walls: close-packed homes around small squares
					if (t < 0.55) {
						const [a, b, d] = ring(3, 0.55, rng() * 6);
						out.push(h(a[0], a[1], { s: 0.82 }));
						out.push(h(b[0], b[1], { s: 0.82 }));
						out.push(h(d[0], d[1], { s: 0.82 }));
					} else if (t < 0.85) {
						const [a, b] = ring(2, 0.5, rng() * 6);
						out.push(h(a[0], a[1], { s: 0.95 }));
						out.push(h(b[0], b[1], { s: 0.95 }));
						out.push(
							P("building_well_yellow", range(rng, -0.2, 0.2), 0.78, {
								s: 1.3,
							}),
						);
					} else {
						out.push(P("tent", -0.4, 0.2, { s: 1.4, rot: 0.8 }));
						out.push(P("crate_long_B", 0.4, 0.45, { s: 1.5 }));
						out.push(P("barrel", 0.5, -0.4, { s: 1.5 }));
					}
					return out;
				}
				if (t < 0.4) {
					out.push(h(range(rng, -0.1, 0.1), -0.05, { s: 1.0 }));
					out.push(P("tree_single_B", -0.62, 0.5, { s: 1.3 }));
					if (rng() < 0.5) out.push(P("barrel", 0.55, 0.5, { s: 1.6 }));
				} else if (t < 0.62) {
					for (const [x, z] of ring(3, 0.52, rng() * 6))
						out.push(
							P("tree_single_B", x, z, {
								s: range(rng, 1.2, 1.5),
								tint: [1.05, 1.0, 0.8],
								rot: rng() * 6,
							}),
						);
				} else if (t < 0.8) {
					out.push(
						P("trees_B_small", 0, 0, {
							rot: sixth(rng),
							tint: [1.0, 1.0, 0.85],
						}),
					);
					out.push(stone(rng, 1.6));
				} else {
					out.push(
						P("hill_single_" + pick(rng, "ABC"), 0, 0, {
							s: 1.5,
							tint: [0.7, 0.9, 0.6],
						}),
					);
					out.push(P("tree_single_A", 0.1, -0.1, { y: 0.3, s: 1.2 }));
				}
				return out;
			}
		}
	}

	// the wall: straight runs through the tile, a tower at every bend and end, a gate where marked
	function wallProps(c) {
		const out = [];
		const L = c.wallLinks;
		const wallRot = (e) => -e * 60 * DEG;
		if (L.length === 2 && (L[1] - L[0]) % 6 === 3) {
			out.push(
				P(c.gate ? "wall_straight_gate" : "wall_straight", 0, 0, {
					rot: wallRot(L[0]),
					s: 1,
				}),
			);
			return out;
		}
		out.push(
			P("building_tower_A_blue", 0, 0, { s: 1.15, rot: faceEdge(L[0] ?? 0) }),
		);
		for (const e of L) {
			const a = edgeAngle(e);
			out.push(
				P("wall_straight", Math.cos(a) * 0.72, Math.sin(a) * 0.72, {
					rot: wallRot(e),
					lx: 0.3,
					s: 1,
				}),
			);
		}
		return out;
	}

	// ----- mountains: one range, rising from foothills to snow -----
	function mountainProps(c, rng, rl) {
		const out = [];
		const pk = c.peak ?? 0;
		if (rl === "mine") {
			out.push(
				P("building_mine_yellow", 0, 0, { rot: facing(c, rng), s: 1.55 }),
			);
			out.push(P("resource_stone", -0.7, 0.55, { s: 1.8, rot: 0.6 }));
			out.push(P("wheelbarrow", 0.7, 0.55, { s: 1.6, rot: 1.9 }));
			out.push(P("rock_single_B", -0.65, -0.55, { s: 2.2 }));
			return out;
		}
		if (rl === "smithy") {
			out.push(
				P("building_blacksmith_red", 0, 0, {
					rot: facing(c, rng),
					s: 1.5,
					smoke: [0.28, 0.95, -0.05],
				}),
			);
			out.push(P("barrel", 0.65, 0.55, { s: 1.6 }));
			out.push(P("resource_stone", -0.6, 0.6, { s: 1.6 }));
			out.push(P("rock_single_C", 0.65, -0.55, { s: 2.2 }));
			return out;
		}
		if (rl === "watch") {
			out.push(
				P("hill_single_" + pick(rng, "ABC"), 0, 0, {
					s: 1.6,
					tint: [0.7, 0.8, 0.7],
				}),
			);
			out.push(
				P(
					rng() < 0.5 ? "building_tower_A_blue" : "building_tower_B_blue",
					0,
					0,
					{ s: 1.2, y: 0.3 },
				),
			);
			out.push(P("rock_single_D", 0.65, 0.55, { s: 2.2 }));
			return out;
		}
		if (pk > 0.2) {
			// a faceted peak whose height follows the ridge; a second, lower summit leans against the big ones
			const m = pick(rng, ["peak_A", "peak_B", "peak_C"]);
			const w = 1.2 + pk * 0.45,
				H = 1.4 + pk * 3.9;
			out.push(P(m, range(rng, -0.12, 0.12), range(rng, -0.12, 0.12), { rot: rng() * 6, s: w, sy: H / w }));
			if (pk > 0.32) {
				const a = rng() * 6.28;
				out.push(P(pick(rng, ["peak_A", "peak_C"]), Math.cos(a) * 0.62, Math.sin(a) * 0.62, { rot: rng() * 6, s: 0.8 + pk * 0.3, sy: (0.8 + pk * 3) / (0.8 + pk * 0.3) }));
			}
			if (pk < 0.5 && rng() < 0.6) out.push(stone(rng, 2.3));
			return out;
		}
		if (pk > 0.07) {
			out.push(
				P("hills_" + pick(rng, "ABC") + "_trees", 0, 0, {
					rot: sixth(rng),
					tint: [0.56, 0.76, 0.6],
					s: 1.05,
				}),
			);
			if (rng() < 0.7)
				out.push(
					P("rock_single_" + pick(rng, "ABCDE"), 0.55, 0.55, { s: 2.3 }),
				);
			return out;
		}
		// foot of the range: scree and a few pines, mostly bare
		const t = rng();
		if (t < 0.45) {
			out.push(P("rock_single_A", -0.4, 0.1, { s: 2.8 }));
			out.push(P("rock_single_D", 0.35, -0.3, { s: 2.6 }));
		} else if (t < 0.8) {
			out.push(
				P("trees_A_small", 0, 0, { rot: sixth(rng), tint: [0.7, 0.9, 0.8] }),
			);
			out.push(stone(rng, 2.4));
		} else out.push(stone(rng, 2.6));
		return out;
	}

	function lakeProps(c, rng, rl) {
		const out = [],
			rot = facing(c, rng);
		const toLake = c.lakeNb.findIndex(Boolean);
		if (c.shallow) {
			// shallow-water tile: lilies and a few reeds on the bed, nothing built
			const n = rng() < (c.heroD <= 2 ? 0.7 : 0.4) ? 1 : 0;
			for (let i = 0; i < n; i++) {
				const th = rng() * 6.283,
					r = Math.sqrt(rng()) * 0.8;
				out.push(
					P(
						pick(rng, ["waterlily_A", "waterlily_B"]),
						Math.cos(th) * r,
						Math.sin(th) * r,
						{
							s: range(rng, 1.8, 2.7),
							y: SEA_Y - c.elev + 0.03,
							rot: rng() * 6,
						},
					),
				);
			}
			if (rng() < 0.2) {
				const th = rng() * 6.283;
				for (let i = 0; i < 3; i++)
					out.push(
						P(
							pick(rng, ["waterplant_B", "waterplant_C"]),
							Math.cos(th) * 0.5 + range(rng, -0.2, 0.2),
							Math.sin(th) * 0.5 + range(rng, -0.2, 0.2),
							{ s: range(rng, 3.4, 4.6), rot: rng() * 6, y: 0.02 },
						),
					);
			}
			return out;
		}
		if (rl === "islet") {
			out.push(
				P("hill_single_" + pick(rng, "ABC"), 0, 0, {
					s: 1.5,
					tint: [0.7, 1.0, 0.75],
				}),
			);
			out.push(P("tree_single_B", -0.1, 0.0, { s: 1.5, y: 0.3 }));
			out.push(P("tree_single_A", 0.4, 0.3, { s: 1.2 }));
			out.push(stone(rng, 2.2));
			for (let i = 0; i < 4; i++) {
				const th = rng() * 6.283;
				out.push(
					P("waterplant_C", Math.cos(th) * 0.85, Math.sin(th) * 0.85, {
						s: range(rng, 3, 4),
						rot: rng() * 6,
					}),
				);
			}
			return out;
		}
		if (rl === "watermill") {
			const e = toLake >= 0 ? toLake : 3;
			out.push(
				P("building_watermill_blue", 0, 0, {
					rot: faceEdge(e) + Math.PI,
					s: 1.5,
				}),
			);
			out.push(P("crate_A_small", 0.7, 0.65, { s: 1.7 }));
			out.push(P("barrel", -0.7, 0.55, { s: 1.7 }));
			out.push(P("sack", 0.6, -0.6, { s: 2.2 }));
			return out;
		}
		if (rl === "hut") {
			out.push(
				P("building_home_A_blue", 0, 0, {
					rot: toLake >= 0 ? faceEdge(toLake) : rot,
					s: 1.2,
					smoke: [0.2, 0.9, -0.22],
				}),
			);
			out.push(P("crate_long_C", -0.6, 0.6, { s: 1.6, rot: 0.2 }));
			out.push(P("barrel", 0.65, 0.55, { s: 1.6 }));
			out.push(P("tree_single_B", 0.0, -0.78, { s: 1.3 }));
			return out;
		}
		if (rl === "jetty") {
			// planks and barrels reaching out over the water
			const e = toLake >= 0 ? toLake : 3;
			const a = edgeAngle(e);
			for (let i = 0; i < 4; i++)
				out.push(
					P(
						"pallet",
						Math.cos(a) * (0.55 + i * 0.42),
						Math.sin(a) * (0.55 + i * 0.42),
						{ s: 2.4, rot: -a, y: i > 1 ? 0.0 : 0 },
					),
				);
			out.push(
				P("barrel", Math.cos(a) * 1.5 + 0.1, Math.sin(a) * 1.5 + 0.1, {
					s: 1.8,
					y: 0.0,
				}),
			);
			out.push(
				P("crate_open", -Math.cos(a) * 0.35 + 0.3, -Math.sin(a) * 0.35, {
					s: 2.2,
				}),
			);
			out.push(
				P("tent", -Math.cos(a) * 0.55 - 0.15, -Math.sin(a) * 0.55 + 0.35, {
					s: 1.5,
					rot: 1.2,
				}),
			);
			return out;
		}
		if (rl === "reeds") {
			const e = toLake >= 0 ? toLake : c.sea.findIndex(Boolean);
			const a = e >= 0 ? edgeAngle(e) : 0;
			for (let i = 0; i < 9; i++) {
				const r = range(rng, 0.5, 1.0),
					th = a + range(rng, -0.6, 0.6);
				out.push(
					P(
						pick(rng, ["waterplant_B", "waterplant_C", "waterplant_C"]),
						Math.cos(th) * r,
						Math.sin(th) * r,
						{ s: range(rng, 3.4, 5), rot: rng() * 6 },
					),
				);
			}
			out.push(
				P("trees_B_small", -Math.cos(a) * 0.35, -Math.sin(a) * 0.35, {
					rot: sixth(rng),
				}),
			);
			return out;
		}
		// quiet shore: soft meadow, a few trees, reeds at the water
		const t = rng();
		if (t < 0.4)
			out.push(
				P(
					pick(rng, ["trees_B_medium", "trees_B_small"]),
					range(rng, -0.1, 0.1),
					range(rng, -0.1, 0.1),
					{ rot: sixth(rng), tint: shade(rng, [0.95, 1.05, 0.85], 0.1) },
				),
			);
		else if (t < 0.7)
			for (const [x, z] of ring(3, 0.55, rng() * 6))
				out.push(
					P(
						pick(rng, ["tree_single_B", "tree_single_B", "tree_single_A"]),
						x,
						z,
						{ s: range(rng, 1.2, 1.55), rot: rng() * 6 },
					),
				);
		else if (t < 0.88) out.push(stone(rng, 1.8));
		if (c.lakeside && toLake >= 0 && rng() < 0.75)
			for (let i = 0; i < 4; i++) {
				const th = edgeAngle(toLake) + range(rng, -0.5, 0.5),
					r = range(rng, 0.75, 0.97);
				out.push(
					P("waterplant_C", Math.cos(th) * r, Math.sin(th) * r, {
						s: range(rng, 3, 4.2),
						rot: rng() * 6,
					}),
				);
			}
		return out;
	}

	function farmProps(c, rng, rl) {
		const out = [];
		if (rl === "windmill") {
			out.push(
				P("building_windmill_yellow", 0, 0, {
					rot: faceEdge(Math.floor(rng() * 6)),
					s: 1.75,
					spin: 1,
				}),
			);
			out.push(P("sack", 0.8, 0.7, { s: 2.4 }));
			out.push(P("crate_long_A", -0.75, 0.6, { s: 1.6, rot: 0.8 }));
			out.push(P("wheelbarrow", 0.75, -0.6, { s: 1.7, rot: 2.2 }));
			return out;
		}
		if (rl === "barn") {
			out.push(
				P("building_home_B_yellow", 0, -0.05, {
					rot: facing(c, rng),
					s: 1.45,
					smoke: [0.3, 1.18, -0.1],
				}),
			);
			out.push(P("building_well_yellow", 0.7, 0.62, { s: 1.4 }));
			out.push(P("crate_A_big", -0.7, 0.6, { s: 1.7 }));
			out.push(P("tree_single_B", -0.7, -0.55, { s: 1.3 }));
			return out;
		}
		if (rl === "orchard") {
			for (const [x, z] of [...ring(4, 0.55, rng() * 6), [0, 0]])
				out.push(
					P("tree_single_B", x, z, {
						s: range(rng, 1.2, 1.5),
						tint: [1.2, 1.0, 0.7],
						rot: rng() * 6,
					}),
				);
			out.push(P("sack", 0.1, 0.8, { s: 2.2 }));
			return out;
		}
		// fields: ripe wheat, young crop, ploughed rows, a hay meadow
		const kind = c.fieldKind;
		const rot = (Math.floor(rng() * 3) * Math.PI) / 3;
		if (kind === "wheat")
			out.push(
				P("wheat_rows", 0, 0, { rot, s: 1, tint: shade(rng, [1, 1, 1], 0.05) }),
			);
		else if (kind === "young")
			out.push(
				P("young_rows", 0, 0, { rot, s: 1, tint: shade(rng, [1, 1, 1], 0.05) }),
			);
		else if (kind === "furrow") out.push(P("furrow_rows", 0, 0, { rot, s: 1 }));
		else {
			out.push(P("sack", -0.4, 0.2, { s: 2.4 }));
			out.push(P("sack", 0.1, 0.45, { s: 2.2 }));
			out.push(P("tree_single_B", 0.5, -0.35, { s: 1.5, tint: [1.2, 1, 0.7] }));
		}
		return out;
	}

	function overpourProps(c, rng, rl) {
		const out = [],
			rot = facing(c, rng);
		if (rl === "tavern") {
			out.push(
				P("building_tavern_yellow", 0, -0.02, {
					rot,
					s: 1.55,
					smoke: [0.15, 1.2, 0.0],
				}),
			);
			out.push(P("barrel", -0.7, 0.62, { s: 1.8 }));
			out.push(P("barrel", -0.45, 0.8, { s: 1.6 }));
			out.push(P("crate_long_B", 0.65, 0.66, { s: 1.6 }));
			out.push(P("flag_yellow", 0.78, -0.55, { s: 2.6 }));
			return out;
		}
		const i = c.i % 4;
		if (i === 0) {
			out.push(
				P("building_home_A_yellow", 0, 0, {
					rot,
					s: 1.1,
					smoke: [0.2, 0.9, -0.22],
				}),
			);
			out.push(P("barrel", 0.6, 0.6, { s: 1.6 }));
		} else if (i === 1) {
			out.push(
				P("building_home_B_red", 0, -0.05, {
					rot,
					s: 1.1,
					smoke: [0.3, 1.18, -0.1],
				}),
			);
			out.push(P("tree_single_B", -0.65, 0.55, { s: 1.3 }));
		} else if (i === 2) {
			out.push(P("building_well_yellow", 0, 0, { s: 1.6 }));
			out.push(P("tent", -0.6, 0.5, { s: 1.4, rot: 0.3 }));
			out.push(P("crate_B_big", 0.55, 0.5, { s: 1.6 }));
		} else {
			out.push(
				P("building_home_A_red", -0.3, 0.0, {
					rot,
					s: 0.95,
					smoke: [0.2, 0.9, -0.22],
				}),
			);
			out.push(
				P("building_home_B_yellow", 0.42, 0.1, {
					rot: rot + 0.4,
					s: 0.95,
					smoke: [0.3, 1.18, -0.1],
				}),
			);
		}
		return out;
	}

	function teaProps(c, rng, rl) {
		const out = [];
		if (rl === "teahouse") {
			out.push(
				P("building_home_A_yellow", 0, -0.2, {
					rot: faceEdge(1),
					s: 1.45,
					smoke: [0.2, 0.9, -0.22],
				}),
			);
			out.push(P("tea_rows", 0, 0.5, { s: 0.55 }));
			out.push(P("barrel", 0.7, -0.55, { s: 1.5 }));
			return out;
		}
		out.push(P("tea_rows", 0, 0, { s: 1, tint: shade(rng, [1, 1, 1], 0.06) }));
		if (c.i % 3 === 0) out.push(P("sack", 0.6, 0.6, { s: 2 }));
		return out;
	}

	function hamletProps(c, rng) {
		const name = names[c.p],
			out = [],
			rot = facing(c, rng);
		const hero =
			(c.depth === 0 && R(c.p).cells.length <= 2) ||
			c.key ===
				R(c.p).cells.reduce((a, b) =>
					dist(a, { x: R(c.p).cx, z: R(c.p).cz }) <=
					dist(b, { x: R(c.p).cx, z: R(c.p).cz })
						? a
						: b,
				).key;
		const idx = R(c.p).cells.indexOf(c);
		switch (name) {
			case "icloud-mover": // a warehouse quay: stacks of crates and carts
				if (hero) {
					out.push(P("building_market_red", 0, 0, { rot, s: 1.25 }));
					out.push(P("crate_A_big", -0.65, 0.6, { s: 1.7 }));
					out.push(P("crate_B_big", 0.65, 0.65, { s: 1.7, rot: 0.6 }));
					out.push(P("barrel", 0.65, -0.6, { s: 1.6 }));
				} else if (idx % 3 === 0) {
					out.push(P("crate_A_big", -0.4, 0.1, { s: 1.9 }));
					out.push(P("crate_long_A", 0.3, 0.5, { s: 1.8, rot: 0.5 }));
					out.push(P("pallet", 0.4, -0.3, { s: 2.1 }));
					out.push(P("barrel", 0.65, 0.25, { s: 1.7 }));
				} else if (idx % 3 === 1) {
					out.push(P("wheelbarrow", -0.3, 0.2, { s: 2, rot: 1 }));
					out.push(P("crate_open", 0.35, 0.4, { s: 2.1 }));
					out.push(
						P("building_home_B_blue", 0.0, -0.5, {
							rot: faceEdge(1),
							s: 0.8,
							smoke: [0.3, 1.18, -0.1],
						}),
					);
				} else {
					out.push(P("building_well_blue", 0.1, 0.0, { s: 1.6 }));
					out.push(P("crate_long_B", -0.5, 0.5, { s: 1.7, rot: 0.9 }));
					out.push(P("sack", 0.5, 0.5, { s: 2.3 }));
				}
				return out;
			case "vball-tracker": // a sand-court camp: tents, flags, targets
				if (hero) {
					out.push(P("tent", -0.25, -0.1, { s: 1.9, rot: 0.4 }));
					out.push(P("tent", 0.45, 0.2, { s: 1.6, rot: 2.4 }));
					out.push(P("flag_red", -0.6, 0.55, { s: 2.6 }));
					out.push(P("flag_blue", 0.7, -0.5, { s: 2.6 }));
					out.push(P("barrel", 0.0, 0.62, { s: 1.6 }));
				} else if (idx % 2) {
					out.push(P("target", -0.3, 0.1, { s: 2.4, rot: 0.4 }));
					out.push(P("target", 0.35, -0.1, { s: 2.4, rot: 3.5 }));
					out.push(P("weaponrack", 0.0, 0.6, { s: 2 }));
				} else {
					out.push(P("tent", -0.2, 0.0, { s: 1.6, rot: 1 }));
					out.push(P("flag_yellow", 0.55, 0.45, { s: 2.6 }));
					out.push(P("crate_long_C", 0.2, -0.55, { s: 1.6, rot: 0.3 }));
				}
				return out;
			case "kwant": // a stone watch on a rock with a catapult
				if (hero) {
					out.push(P("hill_single_C", 0, 0, { s: 1.7 }));
					out.push(
						P("building_tower_catapult_blue", 0, 0, { s: 1.1, y: 0.55 }),
					);
					out.push(P("rock_single_B", 0.65, 0.55, { s: 2.2 }));
				} else if (idx === 1) {
					out.push(P("building_tower_B_blue", 0, 0, { s: 0.95 }));
					out.push(P("weaponrack", 0.65, 0.55, { s: 1.9 }));
				} else {
					out.push(P("rock_single_A", -0.3, 0.2, { s: 3 }));
					out.push(P("rock_single_C", 0.35, -0.2, { s: 2.8 }));
					out.push(P("target", 0.45, 0.55, { s: 2.2 }));
				}
				return out;
			case "kegrun": // a crossroads inn
				if (idx === 0) {
					out.push(
						P("building_home_A_green", 0, 0, {
							rot,
							s: 1.25,
							smoke: [0.2, 0.9, -0.22],
						}),
					);
					out.push(P("tree_single_B", -0.65, 0.6, { s: 1.3 }));
					out.push(P("barrel", 0.6, 0.55, { s: 1.6 }));
				} else if (idx === 1) {
					out.push(P("building_well_blue", 0, 0, { s: 1.6 }));
					out.push(P("bucket_water", 0.5, 0.4, { s: 1.9 }));
					out.push(P("tree_single_A", -0.6, -0.4, { s: 1.3 }));
				} else {
					out.push(
						P("building_home_B_red", 0, 0, {
							rot,
							s: 1.1,
							smoke: [0.3, 1.18, -0.1],
						}),
					);
					out.push(P("sack", 0.6, 0.55, { s: 2.1 }));
				}
				return out;
			case "keg-discord": // two tents and a flag
				out.push(
					P("tent", idx ? 0.3 : -0.3, 0.0, { s: 1.8, rot: idx ? 1 : 0 }),
				);
				out.push(P("flag_red", idx ? -0.55 : 0.55, 0.55, { s: 2.7 }));
				out.push(P("barrel", 0, 0.65, { s: 1.6 }));
				out.push(P("rock_single_C", idx ? 0.65 : -0.65, -0.6, { s: 1.9 }));
				return out;
			case "vivoot": // a fishing camp on the shore
				out.push(P("tent", idx ? 0.35 : -0.35, 0.1, { s: 1.6, rot: 2 }));
				out.push(P("bucket_water", 0, 0.65, { s: 1.9 }));
				out.push(
					P("crate_long_C", idx ? -0.55 : 0.55, -0.4, { s: 1.6, rot: 1 }),
				);
				out.push(P("waterplant_C", 0.0, -0.8, { s: 3.6 }));
				out.push(P("tree_single_B", idx ? 0.7 : -0.7, 0.55, { s: 1.2 }));
				return out;
			case "kegclaude": // a lighthouse on the coast
				out.push(P("hill_single_C", 0, 0, { s: 1.8 }));
				out.push(P("building_tower_A_red", 0, 0, { s: 1.3, y: 0.55 }));
				out.push(P("rock_single_A", 0.7, 0.55, { s: 2.4 }));
				out.push(P("rock_single_D", -0.65, 0.65, { s: 2.1 }));
				return out;
			case "partiful-api": // a party: a pavilion, flags and barrels
				out.push(P("tent", 0, 0, { s: 2.2 }));
				out.push(P("flag_yellow", -0.6, 0.55, { s: 2.7 }));
				out.push(P("flag_red", 0.6, 0.55, { s: 2.7 }));
				out.push(P("flag_blue", 0, -0.75, { s: 2.7 }));
				out.push(P("barrel", 0.55, -0.3, { s: 1.7 }));
				out.push(P("barrel", -0.6, -0.25, { s: 1.6 }));
				return out;
			default: // a project without a designed place yet: a small camp
				out.push(P("tent", idx % 2 ? 0.3 : -0.3, 0.0, { s: 1.8, rot: idx }));
				out.push(P(pick(rng, ["flag_red", "flag_blue", "flag_yellow"]), idx % 2 ? -0.55 : 0.55, 0.55, { s: 2.7 }));
				out.push(P("barrel", 0, -0.65, { s: 1.6 }));
				return out;
		}
	}

	// kinds of field on the farm: ripe wheat dominates, with young crop, ploughed rows and hay
	for (const c of cellsOf(P_KG)) {
		const r = rngFor("field", c.key)();
		c.fieldKind =
			r < 0.5 ? "wheat" : r < 0.7 ? "young" : r < 0.88 ? "furrow" : "hay";
	}

	function propsFor(c) {
		const rng = rngFor("tile", c.key);
		const rl = role.get(c.key) || "";
		if (c.shallow) return lakeProps(c, rng, rl);
		if (c.isRoad && rl !== "castle") {
			if (rl === "wall")
				return [...roadSideProps(c, rng, rl).slice(0, 0), ...wallProps(c)];
			return roadSideProps(c, rng, rl);
		}
		if (c.river) return c.mouth ? riverMouthProps(c, rng) : [];
		switch (c.p) {
			case P_WORK: {
				if (rl === "mill") {
					const rot = facing(c, rng);
					return [
						P("building_lumbermill_green", 0.05, -0.05, { rot, s: 1.55 }),
						P("resource_lumber", -0.7, 0.55, { s: 1.9, rot: 0.6 }),
						P("trees_A_cut", 0, 0, { rot: sixth(rng), s: 0.9 }),
						P("crate_long_A", 0.7, 0.55, { s: 1.6, rot: 1 }),
						P("wheelbarrow", -0.7, -0.5, { s: 1.7, rot: 2 }),
					];
				}
				if (rl === "lodge")
					return [
						P("building_home_A_green", 0, -0.05, {
							rot: facing(c, rng),
							s: 1.5,
							smoke: [0.2, 0.9, -0.22],
						}),
						P("tree_single_A", -0.7, 0.4, { s: 1.4 }),
						P("tree_single_B", 0.65, 0.5, { s: 1.3 }),
						P("resource_lumber", 0.5, -0.5, { s: 1.7, rot: 2 }),
						P("barrel", -0.45, 0.6, { s: 1.7 }),
					];
				if (rl === "camp")
					return [
						P("tent", 0, 0, { s: 1.7, rot: sixth(rng) }),
						P("tent", 0.55, 0.45, { s: 1.3, rot: sixth(rng) }),
						P("barrel", -0.55, 0.25, { s: 1.7 }),
						P("crate_A_big", -0.5, 0.55, { s: 1.6, rot: 1 }),
						P("trees_A_cut", 0, 0, { rot: sixth(rng), s: 0.85 }),
						P("flag_green", 0.6, -0.55, { s: 2.6 }),
					];
				if (rl === "clearing")
					return [
						...ring(2, 0.62, rng() * 6).map(([x, z]) =>
							P("tree_single_B", x, z, { s: 1.4, rot: rng() * 6 }),
						),
						P("tree_single_A_cut", 0.1, 0.1, { s: 1.7 }),
						P("rock_single_C", -0.2, 0.25, { s: 1.8 }),
						P("resource_lumber", 0.15, -0.4, { s: 1.4, rot: 0.4 }),
					];
				return forestProps(c, rng);
			}
			case P_BULL:
				return townProps(c, rng, rl);
			case P_HOME:
				return mountainProps(c, rng, rl);
			case P_VIVI:
				return lakeProps(c, rng, rl);
			case P_KG:
				return farmProps(c, rng, rl);
			case P_OVER:
				return overpourProps(c, rng, rl);
			case P_TEA:
				return teaProps(c, rng, rl);
			default:
				return hamletProps(c, rng);
		}
	}
	function riverMouthProps(c, rng) {
		const e = c.sea.findIndex(Boolean);
		const a = e >= 0 ? edgeAngle(e) : 0;
		const out = [];
		for (let i = 0; i < 6; i++) {
			const th = a + (rng() < 0.5 ? 1 : -1) * range(rng, 0.55, 1.0);
			out.push(
				P("waterplant_C", Math.cos(th) * 0.85, Math.sin(th) * 0.85, {
					s: range(rng, 3, 4.2),
					rot: rng() * 6,
				}),
			);
		}
		out.push(
			P("rock_single_C", -Math.cos(a) * 0.6 + 0.2, -Math.sin(a) * 0.6, {
				s: 2,
			}),
		);
		return out;
	}

	// ----- ground colour of every tile -----
	function groundOf(c) {
		const rl = role.get(c.key) || "";
		const small = SMALL_GROUND[names[c.p]];
		let hex;
		if (c.p === P_WORK)
			hex =
				rl === "clearing" || rl === "camp" || rl === "lodge"
					? GROUND.workbenchClearing
					: rl === "mill"
						? GROUND.workbenchYard
						: GROUND.workbench;
		else if (c.p === P_BULL)
			hex =
				hexDist(c, castle) <= 2 || rl === "wall" || rl === "harbour"
					? GROUND.bullpenTown
					: GROUND.bullpen;
		else if (c.p === P_HOME) {
			const pk = c.peak ?? 0;
			return lerp3(
				lerp3(srgb(GROUND.homeLow), srgb(GROUND.homeMid), clamp01(pk * 3)),
				srgb(GROUND.homeHigh),
				clamp01((pk - 0.45) * 2.2),
			);
		} else if (c.p === P_VIVI)
			hex = c.shallow ? GROUND.viviBed : c.islet ? GROUND.sand : GROUND.vivi;
		else if (c.p === P_KG)
			hex =
				c.fieldKind === "wheat"
					? GROUND.kgengWheat
					: c.fieldKind === "young"
						? GROUND.kgengYoung
						: c.fieldKind === "furrow"
							? GROUND.kgengFurrow
							: GROUND.kgengYard;
		else if (c.p === P_OVER) hex = GROUND.overpour;
		else if (c.p === P_TEA) hex = GROUND.matchamap;
		else hex = small || GROUND.bullpen;
		if (rl === "windmill" || rl === "barn" || rl === "orchard")
			hex = GROUND.kgengYard;
		return srgb(hex);
	}

	{
		// lilies and reeds in the open middle of the lake are owned by the nearest shore tile
		const rng = rngFor("lake");
		const owners = [...cells.values()].filter((c) => c.shallow || c.lakeside);
		for (const L of owners.length ? lake : [])
			for (let i = 0; i < 2; i++) {
				const th = rng() * 6.283,
					r = Math.sqrt(rng()) * 1.0,
					x = L.x + Math.cos(th) * r,
					z = L.z + Math.sin(th) * r;
				const owner = owners.reduce((a, b) =>
					Math.hypot(a.x - x, a.z - z) <= Math.hypot(b.x - x, b.z - z) ? a : b,
				);
				(owner.lakeDecor ||= []).push(
					P(
						i < 7
							? pick(rng, ["waterlily_A", "waterlily_B"])
							: pick(rng, ["waterplant_B", "waterplant_C"]),
						x - owner.x,
						z - owner.z,
						{
							s: i < 7 ? range(rng, 2, 3) : range(rng, 3, 4),
							rot: rng() * 6,
							y: SEA_Y - owner.elev + 0.03,
						},
					),
				);
			}
	}
	for (const c of cells.values()) {
		const props = [...propsFor(c), ...(c.lakeDecor || [])];
		const rng = rngFor("tint", c.key);
		c.props = props;
		c.ground = c.river ? "river" : c.isRoad ? "road" : "grass";
		c.tint = shade(rng, groundOf(c), 0.05);
		const pk = c.peak ?? 0;
		c.skirt = c.p === P_HOME && pk > 0.1 ? SKIRT_ROCK : SKIRT_EARTH;
		c.role = role.get(c.key) || "";
		tiles[c.i] = c;
	}
	// labels sit on a quiet tile near the middle of each region, away from its landmarks
	for (const Rg of regions) {
		let bestT = null,
			bestS = 1e9;
		for (const c of Rg.cells) {
			const open = Rg.p === P_VIVI ? c.shallow : !c.shallow;
			if (!open) continue;
			const centre = Rg.p === P_VIVI ? lakeC : { x: Rg.cx, z: Rg.cz };
			const s = dist(c, centre) + (c.heroD <= 1 && Rg.p !== P_VIVI ? 6 : 0) + (c.role && Rg.p !== P_VIVI ? 4 : 0);
			if (s < bestS) {
				bestS = s;
				bestT = c;
			}
		}
		Rg.labelTile = bestT ? bestT.i : (Rg.cells[0]?.i ?? 0);
	}
	const all = [...cells.values()];
	const minX = Math.min(...all.map((c) => c.x)),
		maxX = Math.max(...all.map((c) => c.x)),
		minZ = Math.min(...all.map((c) => c.z)),
		maxZ = Math.max(...all.map((c) => c.z));
	return {
		tiles,
		cells,
		lake,
		regions,
		center: { x: cx, z: cz },
		bounds: { minX, maxX, minZ, maxZ },
		roadCells,
		riverPath: riverUsed,
		role,
		isRiver: (k) => riverKeys.has(k),
	};
}
