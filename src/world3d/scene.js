// The 3D scene: lights, sky, water, instanced models. `Scene3D.refresh` writes every instance as a function of time.
import {
	ACESFilmicToneMapping,
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	CanvasTexture,
	Color,
	CylinderGeometry,
	IcosahedronGeometry,
	DataTexture,
	DirectionalLight,
	DoubleSide,
	Fog,
	HemisphereLight,
	InstancedBufferAttribute,
	InstancedMesh,
	LinearFilter,
	Matrix4,
	Mesh,
	MeshLambertMaterial,
	PCFShadowMap,
	PerspectiveCamera,
	PlaneGeometry,
	RGBAFormat,
	Scene,
	ShaderMaterial,
	SRGBColorSpace,
	UnsignedByteType,
	Vector2,
	Vector4,
	Vector3,
	WebGLRenderer,
	Object3D,
	Quaternion,
	ClampToEdgeWrapping,
	LinearSRGBColorSpace,
} from "three";
import { toCell, CIRCUM } from "./hexgrid.js";
import { riverPiece, roadPiece } from "./design.js";

const DEG = Math.PI / 180;
export const SEA_LEVEL = -0.2;
const SKIRT_BOTTOM = -1.4;
const DROP_HEIGHT = 7;
const SDF_RES = 0.16,
	SDF_X0 = -34,
	SDF_Z0 = -38,
	SDF_W = 68,
	SDF_H = 76;
const SDF_MAX = 6;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutBack = (x, c = 1.4) => {
	const t = x - 1;
	return 1 + (c + 1) * t * t * t + c * t * t;
};
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

// atlas cell colours: the pack paints everything from one 8x4 palette of vertical gradients
const cellUV = (col, row, along = 0.08) => [
	(col + 0.5) / 8,
	(row + along * 0.9) / 4,
];
const CELL = {
	sand: [3, 2],
	hedgeTop: [4, 1],
	hedgeSide: [1, 2],
	water: [0, 3],
	dirt: [2, 1],
	stone: [6, 1],
	terraceTop: [4, 1],
	clay: [5, 0],
};

function boxGeometry(w, h, d, x, y, z, top, side, taper = 0) {
	// a simple prism with a sloped top rim: positions, normals, uvs, indices
	const hw = w / 2,
		hd = d / 2,
		tw = hw - taper,
		td = hd - taper;
	const p = [],
		n = [],
		uv = [],
		idx = [];
	const face = (a, b, c, d2, nx, ny, nz, uvc) => {
		const base = p.length / 3;
		for (const v of [a, b, c, d2]) {
			p.push(v[0] + x, v[1] + y, v[2] + z);
			n.push(nx, ny, nz);
			uv.push(uvc[0], uvc[1]);
		}
		{ const [pa, pb, pc] = [a, b, c], ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2], vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2]; const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx; if (gx * nx + gy * ny + gz * nz >= 0) idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else idx.push(base, base + 2, base + 1, base, base + 3, base + 2); }
	};
	const A = [-hw, 0, -hd],
		B = [hw, 0, -hd],
		C = [hw, 0, hd],
		D = [-hw, 0, hd],
		a = [-tw, h, -td],
		b = [tw, h, -td],
		c = [tw, h, td],
		dd = [-tw, h, td];
	face(a, dd, c, b, 0, 1, 0, cellUV(...top)); // top
	face(D, C, c, dd, 0, 0.5, 0.8, cellUV(...side, 0.5));
	face(B, A, a, b, 0, 0.5, -0.8, cellUV(...side, 0.5));
	face(C, B, b, c, 0.8, 0.5, 0, cellUV(...side, 0.5));
	face(A, D, dd, a, -0.8, 0.5, 0, cellUV(...side, 0.5));
	const g = new BufferGeometry();
	g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
	g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
	g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
	g.setIndex(idx);
	return g;
}
function mergeGeometries(list) {
	const p = [],
		n = [],
		uv = [],
		idx = [];
	let base = 0;
	for (const g of list) {
		const gp = g.attributes.position.array,
			gn = g.attributes.normal.array,
			gu = g.attributes.uv.array,
			gi = g.index.array;
		p.push(...gp);
		n.push(...gn);
		uv.push(...gu);
		for (const i of gi) idx.push(i + base);
		base += gp.length / 3;
	}
	const out = new BufferGeometry();
	out.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
	out.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
	out.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
	out.setIndex(
		base > 65535
			? new BufferAttribute(new Uint32Array(idx), 1)
			: new BufferAttribute(new Uint16Array(idx), 1),
	);
	return out;
}
function teaRowsGeometry() {
	const parts = [];
	const rows = [-0.66, -0.22, 0.22, 0.66];
	rows.forEach((z, j) => {
		const half = Math.min(0.82, (CIRCUM - Math.abs(z)) * 1.732 - 0.12);
		const stepH = 0.1 + 0.09 * (3 - j);
		parts.push(
			boxGeometry(
				half * 2 + 0.12,
				stepH,
				0.42,
				0,
				0,
				z,
				CELL.terraceTop,
				CELL.stone,
				0.02,
			),
		);
		parts.push(
			boxGeometry(
				half * 2 - 0.1,
				0.2,
				0.22,
				0,
				stepH - 0.01,
				z + 0.05,
				CELL.hedgeTop,
				CELL.hedgeSide,
				0.06,
			),
		);
	});
	return mergeGeometries(parts);
}
function cropRowsGeometry(top, side, h, w, gap, taper, jitter) {
	const parts = [];
	const pitch = w + gap;
	const n = 7;
	for (let j = 0; j < n; j++) {
		const z = (j - (n - 1) / 2) * pitch;
		const half = Math.min(0.9, (CIRCUM - Math.abs(z) - w * 0.5) * 1.732 - 0.1);
		const hh = h * (1 + jitter * (((j * 37) % 5) / 5 - 0.4));
		parts.push(boxGeometry(half * 2, hh, w, 0, 0, z, top, side, taper));
	}
	return mergeGeometries(parts);
}
// a faceted mountain peak of height 1 and base radius 1: rock strata on the steep faces, lighter rock on the ledges
function peakGeometry(seed) {
	let st = seed * 9301 + 49297;
	const rnd = () => ((st = (st * 9301 + 49297) % 233280) / 233280);
	const SEG = 9, ringsH = [0, 0.2, 0.46, 0.74, 1], ringsR = [1, 0.8, 0.56, 0.3, 0];
	const lean = [(rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3];
	const ring = ringsH.map((h, i) => Array.from({ length: SEG }, (_, j) => {
		const a = ((j + (rnd() - 0.5) * 0.4) / SEG) * Math.PI * 2, r = ringsR[i] * (1 + (rnd() - 0.5) * 0.36);
		const hh = h + (i > 0 && i < 4 ? (rnd() - 0.5) * 0.1 : 0);
		return [Math.cos(a) * r + lean[0] * h * h, hh, Math.sin(a) * r + lean[1] * h * h];
	}));
	ring[4] = ring[4].map(() => [lean[0], 1, lean[1]]);
	const p = [], n = [], uv = [];
	const tri = (a, b, c) => {
		const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
		const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
		const outward = nx * (a[0] + b[0] + c[0]) / 3 + nz * (a[2] + b[2] + c[2]) / 3 + ny * 0.2;
		if (outward < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
		const cell = ny > 0.52 ? [6, 1] : [7, 1];
		const o = cellUV(cell[0], cell[1], 0.25 + rnd() * 0.5);
		for (const v of [a, b, c]) { p.push(...v); n.push(nx, ny, nz); uv.push(o[0], o[1]); }
	};
	for (let i = 0; i < 4; i++)
		for (let j = 0; j < SEG; j++) {
			const j2 = (j + 1) % SEG;
			const A = ring[i][j], B = ring[i][j2], C = ring[i + 1][j2], D = ring[i + 1][j];
			if (i < 3) { tri(A, D, C); tri(A, C, B); } else tri(A, D, B);
		}
	const g = new BufferGeometry();
	g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
	g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
	g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
	return g;
}
function pondGeometry() {
	const g = new BufferGeometry(),
		segs = 22,
		p = [0, 0.04, 0],
		n = [0, 1, 0],
		uv = [...cellUV(...CELL.water, 0.1)],
		idx = [];
	for (let i = 0; i < segs; i++) {
		const a = (i / segs) * Math.PI * 2,
			r = 0.62 * (1 + 0.12 * Math.sin(a * 3));
		p.push(Math.cos(a) * r, 0.04, Math.sin(a) * r);
		n.push(0, 1, 0);
		uv.push(...cellUV(...CELL.water, 0.5));
		idx.push(0, 1 + ((i + 1) % segs), 1 + i);
	}
	g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
	g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
	g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
	g.setIndex(idx);
	return g;
}
function bannerGeometry() {
	const parts = [boxGeometry(.07, 2.3, .07, 0, 0, 0, CELL.dirt, CELL.dirt, 0)];
	const flag = (x0, y0, x1, y1, tip, cell) => { // a pennant seen from both sides
		const g = new BufferGeometry(), p = [x0, y0, 0, x1, y0, 0, tip, (y0 + y1) / 2, 0, x0, y1, 0], uv = [], n = [];
		for (let i = 0; i < 4; i++) { uv.push(...cellUV(...cell, .3)); n.push(0, 0, 1); }
		g.setAttribute('position', new BufferAttribute(new Float32Array([...p]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
		g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]); return g;
	};
	parts.push(flag(.035, 1.25, .035, 2.2, .0, CELL.dirt)); parts.pop();
	const pen = new BufferGeometry(), pp = [.03, 1.3, 0, .03, 2.15, 0, 1.0, 1.72, 0], pu = [], pn = [];
	for (let i = 0; i < 3; i++) { pu.push(...cellUV(6, 2, .2)); pn.push(0, 0, 1); }
	pen.setAttribute('position', new BufferAttribute(new Float32Array(pp), 3)); pen.setAttribute('normal', new BufferAttribute(new Float32Array(pn), 3)); pen.setAttribute('uv', new BufferAttribute(new Float32Array(pu), 2)); pen.setIndex([0, 2, 1]);
	const back = new BufferGeometry(); back.setAttribute('position', new BufferAttribute(new Float32Array(pp), 3)); back.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, -1, 0, 0, -1, 0, 0, -1]), 3)); back.setAttribute('uv', new BufferAttribute(new Float32Array(pu), 2)); back.setIndex([0, 1, 2]);
	parts.push(pen, back);
	return mergeGeometries(parts);
}
function skirtGeometry(sideUV) {
	const R = CIRCUM * 0.999,
		p = [],
		n = [],
		uv = [],
		idx = [];
	for (let i = 0; i < 6; i++) {
		const a0 = (90 + 60 * i) * DEG,
			a1 = (90 + 60 * (i + 1)) * DEG,
			am = (a0 + a1) / 2,
			base = p.length / 3;
		const v0 = [Math.cos(a0) * R, Math.sin(a0) * R],
			v1 = [Math.cos(a1) * R, Math.sin(a1) * R];
		for (const [vx, vz, y] of [
			[v0[0], v0[1], 0],
			[v1[0], v1[1], 0],
			[v1[0], v1[1], -1],
			[v0[0], v0[1], -1],
		]) {
			p.push(vx, y, vz);
			n.push(Math.cos(am), 0, Math.sin(am));
			uv.push(sideUV[0], sideUV[1]);
		}
		idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
	}
	const g = new BufferGeometry();
	g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
	g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
	g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
	g.setIndex(idx);
	return g;
}
function hexDiscGeometry(r0, r1) {
	// flat glow: bright inside, fades outward
	const R = CIRCUM,
		p = [0, 0, 0],
		alpha = [1],
		idx = [];
	for (let i = 0; i < 6; i++) {
		const a = (90 + 60 * i) * DEG;
		p.push(Math.cos(a) * R * r0, 0, Math.sin(a) * R * r0);
		alpha.push(0.55);
	}
	for (let i = 0; i < 6; i++) {
		const a = (90 + 60 * i) * DEG;
		p.push(Math.cos(a) * R * r1, 0, Math.sin(a) * R * r1);
		alpha.push(0);
	}
	for (let i = 0; i < 6; i++) {
		const j = (i + 1) % 6;
		idx.push(0, 1 + j, 1 + i);
		idx.push(1 + i, 1 + j, 7 + j);
		idx.push(1 + i, 7 + j, 7 + i);
	}
	const g = new BufferGeometry();
	g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
	g.setAttribute("aAlpha", new BufferAttribute(new Float32Array(alpha), 1));
	g.setIndex(idx);
	return g;
}
function hexRingGeometry(r0, r1) {
	// a flat outline of one tile: a bright band between two hexagons
	const R = CIRCUM,
		p = [],
		alpha = [],
		idx = [];
	for (const r of [r0, r1])
		for (let i = 0; i < 6; i++) {
			const a = (90 + 60 * i) * DEG;
			p.push(Math.cos(a) * R * r, 0, Math.sin(a) * R * r);
			alpha.push(1);
		}
	for (let i = 0; i < 6; i++) {
		const j = (i + 1) % 6;
		idx.push(i, j, 6 + j, i, 6 + j, 6 + i);
	}
	const g = new BufferGeometry();
	g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
	g.setAttribute("aAlpha", new BufferAttribute(new Float32Array(alpha), 1));
	g.setIndex(idx);
	return g;
}
function beamGeometry() {
	const g = new CylinderGeometry(0.1, 0.34, 4.6, 10, 1, true);
	g.translate(0, 2.3, 0);
	const a = new Float32Array(g.attributes.position.count);
	for (let i = 0; i < a.length; i++)
		a[i] = g.attributes.position.getY(i) > 2.3 ? 0 : 0.42;
	g.setAttribute("aAlpha", new BufferAttribute(a, 1));
	return g;
}

// ---- shared lit material, patched for per-instance tint, contact darkening and soft ground variation ----
function makeMaterial(atlas, spin = null, shared = null) {
	const m = new MeshLambertMaterial({ map: atlas });
	m.userData.uTime = shared ? shared.uTime : { value: 0 };
	m.userData.uSnow = shared ? shared.uSnow : { value: new Vector2(3.3, 4.5) };
	if (spin) m.userData.uSpin = { value: new Vector4(spin.pivot[0], spin.pivot[1], spin.pivot[2], spin.rate) };
	m.onBeforeCompile = (shader) => {
		shader.uniforms.uTime = m.userData.uTime;
		shader.uniforms.uSnow = m.userData.uSnow;
		if (spin) shader.uniforms.uSpin = m.userData.uSpin;
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nattribute vec4 aTint;\nvarying vec4 vTint;\nvarying float vLocalY;\nvarying float vUp;\nvarying vec3 vWorld;",
			)
			.replace(
				"#include <begin_vertex>",
				spin
					? `#include <begin_vertex>
vTint = aTint; vLocalY = position.y; vUp = normal.y;
float sa = uTime * uSpin.w + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
float sc_ = cos(sa), ss_ = sin(sa);
vec3 sp_ = transformed;
${spin.axis === 2 ? "sp_ = vec3(sc_ * sp_.x - ss_ * sp_.y, ss_ * sp_.x + sc_ * sp_.y, sp_.z);" : "sp_ = vec3(sp_.x, sc_ * sp_.y - ss_ * sp_.z, ss_ * sp_.y + sc_ * sp_.z);"}
transformed = sp_ + uSpin.xyz;
vWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`
					: "#include <begin_vertex>\nvTint = aTint; vLocalY = position.y; vUp = normal.y;\nvWorld = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;",
			);
		if (spin)
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform vec4 uSpin;")
				.replace(
					"#include <beginnormal_vertex>",
					`#include <beginnormal_vertex>
{ float a_ = uTime * uSpin.w + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3; float c_ = cos(a_), s_ = sin(a_);
${spin.axis === 2 ? "objectNormal = vec3(c_ * objectNormal.x - s_ * objectNormal.y, s_ * objectNormal.x + c_ * objectNormal.y, objectNormal.z);" : "objectNormal = vec3(objectNormal.x, c_ * objectNormal.y - s_ * objectNormal.z, s_ * objectNormal.y + c_ * objectNormal.z);"} }`,
				);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				"#include <common>\nvarying vec4 vTint;\nvarying float vLocalY;\nvarying float vUp;\nvarying vec3 vWorld;\nuniform float uTime;\nuniform vec2 uSnow;",
			)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>
        float topMask = smoothstep(.55, .85, vUp);
        float flatM = step(1.5, vTint.a);
        float ground = step(.5, vTint.a) * (1.0 - flatM);
        vec3 base = diffuseColor.rgb;
        // ground: the lime grass cell becomes the region's own colour, flat so tile seams stay quiet
        float isGrass = step(base.r * .95, base.g) * step(.3 * base.g, base.r) * step(base.b, .32 * base.g);
        float blotch = sin(vWorld.x * .43 + sin(vWorld.z * .21) * 1.9) * sin(vWorld.z * .37 - vWorld.x * .17) + .5 * sin(vWorld.x * 1.3 + vWorld.z * .9) + .35 * sin(vWorld.x * .11 + vWorld.z * .13);
        vec3 groundCol = vTint.rgb * (1.0 + blotch * .075);
        vec3 propCol = base * vTint.rgb;
        vec3 outCol = propCol;
        if (ground > .5) outCol = mix(base, groundCol * mix(.9, 1.0, topMask), isGrass);
        // rock and snow: grey stone high up turns white, more so on upward faces
        float mx = max(base.r, max(base.g, base.b)), mn = min(base.r, min(base.g, base.b));
        float greyish = 1.0 - smoothstep(.2, .42, (mx - mn) / max(mx, .02));
        float sn = smoothstep(uSnow.x, uSnow.y, vWorld.y + blotch * .22) * greyish * smoothstep(.15, .6, vUp);
        outCol = mix(outCol, vec3(.93, .96, 1.0) * (.8 + .2 * vUp), sn);
        outCol = mix(outCol, vTint.rgb * (.7 + .3 * smoothstep(-.9, -.1, vLocalY)), flatM);
        diffuseColor.rgb = outCol;
        float ao = mix(.55, 1.0, smoothstep(.0, .5, vLocalY));
        diffuseColor.rgb *= mix(ao, 1.0, max(ground, flatM));`,
			);
	};
	m.customProgramCacheKey = () => (spin ? "world-spin" + spin.axis : "world-lambert");
	return m;
}

const HALF_DAY_SCALE = 1;

export class Scene3D {
	constructor({ canvas, models, atlas, world, reduced }) {
		this.world = world;
		this.models = models;
		this.reduced = reduced;
		this.renderer = new WebGLRenderer({
			canvas,
			antialias: true,
			powerPreference: "high-performance",
			alpha: false,
		});
		const r = this.renderer;
		r.outputColorSpace = SRGBColorSpace;
		r.toneMapping = ACESFilmicToneMapping;
		r.toneMappingExposure = 1.12;
		r.shadowMap.enabled = true;
		r.shadowMap.type = PCFShadowMap;
		r.shadowMap.autoUpdate = false;
		this.scene = new Scene();
		this.fogColor = new Color(0xd9e4e2);
		this.scene.fog = new Fog(this.fogColor, 90, 230);
		this.scene.background = this.makeSky();
		this.camera = new PerspectiveCamera(34, 1, 2, 500);
		this.time = 0;
		this.material = makeMaterial(atlas);
		this.shadowDirty = true;
		this.addLights();
		this.addWater();
		this.buildBatches();
		this.addClouds();
		this.sdfTime = -1;
		this.lod = 0;
	}

	makeSky() {
		const c = document.createElement("canvas");
		c.width = 4;
		c.height = 256;
		const g = c.getContext("2d");
		const gr = g.createLinearGradient(0, 0, 0, 256);
		gr.addColorStop(0, "#5f9fd0");
		gr.addColorStop(0.5, "#9fcbe0");
		gr.addColorStop(0.85, "#e6eee2");
		gr.addColorStop(1, "#f6e6c6");
		g.fillStyle = gr;
		g.fillRect(0, 0, 4, 256);
		const t = new CanvasTexture(c);
		t.colorSpace = SRGBColorSpace;
		return t;
	}

	addLights() {
		this.sunDir = new Vector3(-0.66, 0.40, 0.64).normalize();
		this.sun = new DirectionalLight(0xffcf96, 3.2);
		this.sun.position.copy(this.sunDir).multiplyScalar(70);
		this.sun.castShadow = true;
		const s = this.sun.shadow;
		s.mapSize.set(3072, 3072);
		s.camera.left = -36;
		s.camera.right = 36;
		s.camera.top = 36;
		s.camera.bottom = -36;
		s.camera.near = 20;
		s.camera.far = 190;
		s.bias = -0.0009;
		s.normalBias = 0.1;
		s.radius = 4;
		this.scene.add(this.sun, this.sun.target);
		this.hemi = new HemisphereLight(0xb4d0ee, 0x93785a, 1.5);
		this.scene.add(this.hemi);
	}

	// ----- water -----
	addWater() {
		this.sdfData = new Uint8Array(
			Math.ceil(SDF_W / SDF_RES) * Math.ceil(SDF_H / SDF_RES) * 4,
		);
		this.sdfCols = Math.ceil(SDF_W / SDF_RES);
		this.sdfRows = Math.ceil(SDF_H / SDF_RES);
		this.sdfTex = new DataTexture(
			this.sdfData,
			this.sdfCols,
			this.sdfRows,
			RGBAFormat,
			UnsignedByteType,
		);
		this.sdfTex.minFilter = LinearFilter;
		this.sdfTex.magFilter = LinearFilter;
		this.sdfTex.wrapS = this.sdfTex.wrapT = ClampToEdgeWrapping;
		this.sdfTex.needsUpdate = true;
		this.sdfData.fill(255);
		// which ship owns each texel (static): -1 for sea
		const { center, tiles } = this.world,
			cols = this.sdfCols,
			rows = this.sdfRows;
		this.texOwner = new Int16Array(cols * rows).fill(-1);
		const byKey = new Map(tiles.map((c) => [c.q + "," + c.r, c.i]));
		for (let j = 0; j < rows; j++)
			for (let i = 0; i < cols; i++) {
				const x = SDF_X0 + (i + 0.5) * SDF_RES,
					z = SDF_Z0 + (j + 0.5) * SDF_RES;
				const [q, r] = toCell(x + center.x, z + center.z);
				const owner = byKey.get(q + "," + r);
				if (owner !== undefined) this.texOwner[j * cols + i] = owner;
			}
		this.shallowOf = new Uint8Array(tiles.length);
		for (const t of tiles) this.shallowOf[t.i] = t.shallow ? 1 : 0;
		this.reach = new Uint8Array(cols * rows); this.reachStack = new Int32Array(cols * rows + 8);
		const longest = Math.max(cols, rows);
		this.edtF = new Float64Array(cols * rows);
		this.edtLine = new Float64Array(longest);
		this.edtOut = new Float64Array(longest);
		this.edtV = new Int32Array(longest);
		this.edtZ = new Float64Array(longest + 1);
		const uniforms = {
			uTime: { value: 0 },
			uSdf: { value: this.sdfTex },
			uSdfBox: { value: [SDF_X0, SDF_Z0, SDF_W, SDF_H] },
			uSun: { value: this.sunDir.clone() },
			uFogColor: { value: this.fogColor },
			uFogNear: { value: 90 },
			uFogFar: { value: 230 },
			uClouds: {
				value: Array.from({ length: 8 }, () => new Vector3(1e4, 1e4, 1)),
			},
			uMotion: { value: this.reduced ? 0 : 1 },
		};
		const mat = new ShaderMaterial({
			uniforms,
			fog: false,
			toneMapped: true,
			vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
			transparent: true,
			depthWrite: false,
			fragmentShader: `
        precision highp float;
        uniform float uTime, uFogNear, uFogFar, uMotion; uniform sampler2D uSdf; uniform vec4 uSdfBox; uniform vec3 uSun, uFogColor; uniform vec3 uClouds[8];
        varying vec3 vW;
        vec4 sdfTex(vec2 xz){ vec2 uv = (xz - uSdfBox.xy) / uSdfBox.zw; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(1.0, 0.0, 0.0, 1.0); return texture2D(uSdf, uv); }
        void main(){
          float t = uTime * uMotion;
          vec2 p = vW.xz;
          vec4 S = sdfTex(p);
          float d = max(S.r * ${SDF_MAX.toFixed(1)} - .05, 0.0);
          float lake = smoothstep(.2, .8, S.g);
          float bed = S.b;
          // gentle swell from a few slow waves, no noise lookups so nothing looks pixelated
          vec2 g = vec2(0.0);
          g += vec2(cos(p.x * .8 + t * .7) * .055, cos(p.y * .9 - t * .6) * .05);
          g += vec2(cos(dot(p, vec2(1.3, .7)) * 1.1 + t * 1.1)) * vec2(.045, .025);
          g += vec2(cos(dot(p, vec2(-.6, 1.6)) * 1.7 - t * .9)) * vec2(-.02, .04);
          vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uSun);
          float fres = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 4.0);
          // depth tint: bright turquoise at the shore, deepening with distance from land
          vec3 shallowC = mix(vec3(.38, .80, .74), vec3(.17, .62, .62), lake);
          vec3 midC = mix(vec3(.10, .52, .66), vec3(.07, .42, .58), lake);
          vec3 deepC = mix(vec3(.04, .24, .42), vec3(.04, .26, .46), lake);
          float k = 1.0 - exp(-d * mix(.42, 1.7, lake));
          vec3 col = mix(shallowC, midC, smoothstep(0.0, .4, k));
          col = mix(col, deepC, smoothstep(.35, 1.0, k));
          col *= .94 + .06 * sin(p.x * .13 + p.y * .09) + .04 * sin(p.x * .07 - p.y * .11 + 1.3);
          // soft swell lines that run parallel to the shore
          float rings = sin(d * 6.5 - t * .75 + sin(p.x * .45 + p.y * .35) * 1.3);
          col += vec3(.55, .85, .9) * smoothstep(.62, 1.0, rings) * smoothstep(3.6, .5, d) * smoothstep(.15, .45, d) * .07;
          // land shadow on the water, away from the sun
          vec2 sh = -normalize(L.xz) * .9;
          col *= 1.0 - .22 * (1.0 - smoothstep(.0, .6, sdfTex(p + sh).r * ${SDF_MAX.toFixed(1)})) * smoothstep(.1, .5, d);
          // sun glint and a little sky
          vec3 R = reflect(-L, n);
          float spec = pow(max(dot(R, V), 0.0), 140.0);
          col += vec3(1.0, .90, .68) * spec * .55;
          col = mix(col, vec3(.62, .80, .92), fres * .35);
          // shore foam: a soft band, a thin wash line that breathes in and out
          float edge = d + sin(p.x * 3.1 + t * .8) * .02 + sin(p.y * 2.7 - t * .6) * .025 + sin((p.x + p.y) * 4.7 + t) * .012;
          float foam = smoothstep(mix(.19, .12, lake), .03, edge) * .88;
          float washAt = .34 + .06 * sin(t * .7);
          foam += smoothstep(.028, .0, abs(edge - washAt)) * .38 * smoothstep(.1, .3, d) * (1.0 - lake * .5);
          col = mix(col, vec3(.98, .99, .96), clamp(foam, 0.0, 1.0));
          for (int i = 0; i < 8; i++) { vec3 c = uClouds[i]; float dd = length(p - c.xy) / c.z; col *= 1.0 - .12 * smoothstep(1.0, .35, dd); }
          float fd = distance(cameraPosition, vW); float fogF = smoothstep(uFogNear, uFogFar, fd);
          col = mix(col, uFogColor, fogF);
          float alpha = 1.0 - bed * .4 * (1.0 - foam * .5);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
			});
		this.waterMat = mat;
		const m = new Mesh(new PlaneGeometry(700, 700), mat);
		m.rotation.x = -Math.PI / 2;
		m.position.y = SEA_LEVEL;
		m.renderOrder = -1;
		this.water = m;
		this.scene.add(m);
	}

	// distance to the nearest present land tile, in a texture the water shader reads
	updateSdf(present) {
		const cols = this.sdfCols,
			rows = this.sdfRows,
			f = this.edtF,
			INF = 1e20;
		for (let k = 0; k < f.length; k++) {
			const o = this.texOwner[k];
			f[k] = o >= 0 && present[o] && !this.shallowOf[o] ? 0 : INF;
		}
		const line = this.edtLine,
			out = this.edtOut,
			v = this.edtV,
			z = this.edtZ;
		const transform = (n) => {
			// Felzenszwalb squared distance transform of line[0..n)
			let k = 0;
			v[0] = 0;
			z[0] = -INF;
			z[1] = INF;
			for (let q = 1; q < n; q++) {
				let s;
				for (;;) {
					const p = v[k];
					s = (line[q] + q * q - (line[p] + p * p)) / (2 * q - 2 * p);
					if (s <= z[k]) k--;
					else break;
				}
				k++;
				v[k] = q;
				z[k] = s;
				z[k + 1] = INF;
			}
			k = 0;
			for (let q = 0; q < n; q++) {
				while (z[k + 1] < q) k++;
				const p = v[k];
				out[q] = (q - p) * (q - p) + line[p];
			}
		};
		for (let i = 0; i < cols; i++) {
			for (let j = 0; j < rows; j++) line[j] = f[j * cols + i];
			transform(rows);
			for (let j = 0; j < rows; j++) f[j * cols + i] = out[j];
		}
		for (let j = 0; j < rows; j++) {
			const base = j * cols;
			for (let i = 0; i < cols; i++) line[i] = f[base + i];
			transform(cols);
			for (let i = 0; i < cols; i++) f[base + i] = out[i];
		}
		// open sea is the water you can reach from the edge of the map; the rest is lake
		const reach = this.reach, stack = this.reachStack; reach.fill(0); let sp = 0;
		const seed = k => { if (this.texOwner[k] < 0 || !present[this.texOwner[k]] || this.shallowOf[this.texOwner[k]]) { if (!reach[k]) { reach[k] = 1; stack[sp++] = k; } } };
		for (let i = 0; i < cols; i++) { seed(i); seed((rows - 1) * cols + i); }
		for (let j = 0; j < rows; j++) { seed(j * cols); seed(j * cols + cols - 1); }
		while (sp) { const k = stack[--sp], i = k % cols, j = (k - i) / cols; if (i > 0) seed(k - 1); if (i < cols - 1) seed(k + 1); if (j > 0) seed(k - cols); if (j < rows - 1) seed(k + cols); }
		for (let k = 0; k < f.length; k++) {
			const d = Math.sqrt(f[k]) * SDF_RES, water = f[k] > 0, o = this.texOwner[k];
			this.sdfData[k * 4] = d >= SDF_MAX ? 255 : Math.round((d / SDF_MAX) * 255);
			this.sdfData[k * 4 + 1] = water && !reach[k] ? 255 : 0;
			this.sdfData[k * 4 + 2] = o >= 0 && present[o] && this.shallowOf[o] ? 255 : 0;
			this.sdfData[k * 4 + 3] = 255;
		}
		this.sdfTex.needsUpdate = true;
	}

	// ----- instanced meshes -----
	buildBatches() {
		const { tiles, roadCells, riverPath } = this.world;
		const count = new Map();
		const need = (name, n = 1) => count.set(name, (count.get(name) || 0) + n);
		for (const t of tiles) for (const p of t.props) need(p.m);
		const grassN = tiles.length;
		need("hex_grass", grassN);
		for (const L of "ABCDEFGHIJKLM") need("hex_road_" + L, roadCells.size);
		for (const L of [
			"A",
			"A_curvy",
			"B",
			"C",
			"D",
			"E",
			"F",
			"G",
			"H",
			"I",
			"J",
			"K",
			"L",
		])
			need("hex_river_" + L, riverPath.length + 2);
		need("banner", 90);
		need("building_scaffolding", 80);
		need("flag_red", 90);
		need("building_dirt", 80);
		need("building_stage_B", 80);
		this.batches = new Map();
		this.spinBatches = [];
		const mat = this.material;
		const proc = {
			pond: pondGeometry(),
			tea_rows: teaRowsGeometry(),
			banner: bannerGeometry(),
			peak_A: peakGeometry(3),
			peak_B: peakGeometry(7),
			peak_C: peakGeometry(11),
			wheat_rows: cropRowsGeometry([3, 1], [3, 1], 0.5, 0.17, 0.07, 0.05, 0.25),
			young_rows: cropRowsGeometry([4, 1], [4, 1], 0.2, 0.2, 0.08, 0.05, 0.2),
			furrow_rows: cropRowsGeometry([5, 0], [5, 0], 0.11, 0.22, 0.1, 0.06, 0.1),
		};
		const hexGrass = this.models["hex_grass"][0].geometry;
		// read the side colour of a grass tile: the vertex lowest on a vertical face
		const pos = hexGrass.attributes.position,
			nor = hexGrass.attributes.normal,
			uvA = hexGrass.attributes.uv;
		let sideUV = [0.35, 0.4],
			lowest = 9;
		for (let i = 0; i < pos.count; i++)
			if (Math.abs(nor.getY(i)) < 0.2 && pos.getY(i) < lowest) {
				lowest = pos.getY(i);
				sideUV = [uvA.getX(i), uvA.getY(i)];
			}
		this.skirt = this.makeBatch(
			"skirt",
			skirtGeometry(sideUV),
			grassN + 4,
			true,
		);
		for (const [name, n] of count) {
			if (proc[name]) {
				this.batches.set(name, this.makeBatch(name, proc[name], n, true));
				continue;
			}
			const parts = this.models[name];
			if (!parts) {
				console.warn("missing model", name);
				continue;
			}
			const entry = { statics: [], lows: [], spins: [] };
			for (const part of parts) {
				if (part.kind === "spin") {
					const axis = part.part === "saw" ? 0 : 2;
					const rate = name.includes("windmill") ? 0.8 : name.includes("watermill") ? 0.6 : 1.8;
					const b = this.makeBatch(
						name + ":" + part.part,
						part.geometry,
						n,
						false,
						makeMaterial(this.material.map, { pivot: part.pivot, axis, rate }, this.material.userData),
					);
					b.pivot = part.pivot;
					b.axis = axis;
					b.mesh.castShadow = false;
					entry.spins.push(b);
				} else {
					const full = this.makeBatch(name, part.geometry, n, true);
					entry.statics.push(full);
					entry.lows.push(part.lodGeometry ? this.makeBatch(name + ":lod", part.lodGeometry, n, true) : full);
				}
			}
			this.batches.set(name, entry);
		}
		// light pools and beams
		const glowMat = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			blending: AdditiveBlending,
			uniforms: { uTime: this.material.userData.uTime },
			vertexShader:
				"attribute float aAlpha; attribute vec4 aTint; varying float vA; varying vec3 vC; void main(){ vA = aAlpha; vC = aTint.rgb; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.0); }",
			fragmentShader:
				"uniform float uTime; varying float vA; varying vec3 vC; void main(){ float pulse = .82 + .18 * sin(uTime * 2.4); gl_FragColor = vec4(vC * vA * pulse, 1.0); }",
		});
		this.glow = this.makeBatch(
			"glow",
			hexDiscGeometry(0.55, 1.45),
			90,
			false,
			glowMat,
		);
		this.beam = this.makeBatch(
			"beam",
			beamGeometry(),
			90,
			false,
			glowMat.clone(),
		);
		this.beam.mesh.material.side = DoubleSide;
		// the chosen tile's outline shows through whatever is built on it
		this.ring = this.makeBatch("ring", hexRingGeometry(0.88, 0.99), 4, false, glowMat.clone());
		this.ring.mesh.material.side = DoubleSide;
		this.ring.mesh.material.depthTest = false;
		this.ring.mesh.renderOrder = 6;
		const smokeMat = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: { uTime: this.material.userData.uTime, uMotion: { value: this.reduced ? 0 : 1 } },
			vertexShader: `attribute vec4 aTint; uniform float uTime, uMotion; varying float vA; varying vec3 vN;
				void main(){
					float life = fract(uTime * uMotion * .16 + aTint.x);
					vec3 center = instanceMatrix[3].xyz; float sc = instanceMatrix[0].x;
					vec3 off = vec3(.22 * life + .1 * sin(life * 5.0 + aTint.x * 20.0), life * 1.15 * sc, .1 * life);
					float grow = (.7 + life * 2.2) * sc;
					vA = smoothstep(.0, .1, life) * pow(1.0 - life, 1.4) * .5; vN = normalize(normalMatrix * normal);
					gl_Position = projectionMatrix * viewMatrix * vec4(center + off + position * grow, 1.0);
				}`,
			fragmentShader: `varying float vA;
varying vec3 vN;
void main(){
 float soft = smoothstep(.05, .85, abs(vN.z));
 gl_FragColor = vec4(vec3(.93, .92, .92), vA * soft);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
		});
		this.smoke = this.makeBatch("smoke", new IcosahedronGeometry(0.1, 1), 700, false, smokeMat);
		this.smoke.mesh.receiveShadow = false;
		this.smoke.mesh.renderOrder = 4;
		this.smokeMat = smokeMat;
		this.glow.mesh.renderOrder = 2;
		this.beam.mesh.renderOrder = 3;
	}

	makeBatch(name, geometry, capacity, shadows, material = this.material) {
		const g = geometry; // each batch owns an instanced tint attribute on its (shared) geometry
		const tint = new Float32Array(capacity * 4);
		const attr = new InstancedBufferAttribute(tint, 4);
		attr.setUsage(35048);
		g.setAttribute("aTint", attr);
		const mesh = new InstancedMesh(g, material, capacity);
		mesh.instanceMatrix.setUsage(35048);
		mesh.frustumCulled = false;
		mesh.count = 0;
		mesh.castShadow = shadows;
		mesh.receiveShadow = shadows;
		mesh.name = name;
		this.scene.add(mesh);
		return {
			mesh,
			tint,
			attr,
			capacity,
			n: 0,
			matrix: mesh.instanceMatrix.array,
			name,
		};
	}

	addClouds() {
		this.clouds = [];
		const big = this.models["cloud_big"][0].geometry,
			small = this.models["cloud_small"][0].geometry;
		const cloudMat = new MeshLambertMaterial({
			map: this.material.map,
			emissive: 0x6f7f8c,
			emissiveIntensity: 0.55,
			fog: true,
		});
		this.cloudBatch = this.makeBatch("cloud", big, 8, false, cloudMat);
		this.cloudSmall = this.makeBatch("cloudS", small, 8, false, cloudMat);
		for (const b of [this.cloudBatch, this.cloudSmall])
			b.mesh.receiveShadow = false;
		const layout = [
			[0, 44, 12, 1.5, 0.0],
			[1, 50, 15, 1.1, 1.1],
			[2, 40, 13, 1.7, 2.3],
			[3, 48, 14, 1.2, 3.4],
			[4, 42, 16, 1.4, 4.4],
			[5, 52, 11, 1.0, 5.5],
		];
		for (const [i, rad, h, s, a] of layout)
			this.clouds.push({
				big: i % 2 === 0,
				rad,
				h,
				s,
				a,
				rate: 0.006 + 0.002 * (i % 3),
			});
	}

	setClouds(time) {
		const u = this.waterMat.uniforms.uClouds.value;
		let nb = 0,
			ns = 0;
		const m = new Matrix4(),
			q = new Quaternion(),
			sc = new Vector3(),
			pos = new Vector3(),
			yAxis = new Vector3(0, 1, 0);
		this.clouds.forEach((c, i) => {
			const a = c.a + (this.reduced ? 0 : time * c.rate),
				x = Math.cos(a) * c.rad * 1.0,
				z = Math.sin(a) * c.rad * 1.12;
			pos.set(x, c.h, z);
			q.setFromAxisAngle(yAxis, -a);
			// clouds that would sit over the lower part of the frame (or on top of the island) are left out of the picture; their shadows stay on the sea
			const pr = pos.clone().project(this.camera);
			const hide = pr.y < -0.35 || pr.z > 1 || Math.hypot(x, z) < 30;
			sc.setScalar(hide ? 0.001 : c.s * 1.7);
			m.compose(pos, q, sc);
			const b = c.big ? this.cloudBatch : this.cloudSmall;
			m.toArray(b.matrix, (c.big ? nb : ns) * 16);
			b.tint.set([1, 1, 1, 0], (c.big ? nb : ns) * 4);
			if (c.big) nb++;
			else ns++;
			u[i].set(x, z, 6.5 * c.s);
		});
		this.cloudBatch.mesh.count = nb;
		this.cloudSmall.mesh.count = ns;
		for (const b of [this.cloudBatch, this.cloudSmall]) {
			b.mesh.instanceMatrix.needsUpdate = true;
			b.attr.needsUpdate = true;
		}
	}

	// ----- per-frame world writer -----
	begin() {
		for (const e of this.batches.values()) {
			if (e.statics) {
				e.statics.forEach((b) => (b.n = 0));
				e.lows.forEach((b) => (b.n = 0));
				e.spins.forEach((b) => (b.n = 0));
			} else e.n = 0;
		}
		this.skirt.n = 0;
		this.glow.n = 0;
		this.beam.n = 0;
		this.ring.n = 0;
		this.smoke.n = 0;
	}

	write(b, x, y, z, rotY, sx, sy, sz, tint, mode) {
		if (b.n >= b.capacity) return;
		const c = Math.cos(rotY),
			s = Math.sin(rotY),
			a = b.matrix,
			o = b.n * 16;
		a[o] = c * sx;
		a[o + 1] = 0;
		a[o + 2] = -s * sx;
		a[o + 3] = 0;
		a[o + 4] = 0;
		a[o + 5] = sy;
		a[o + 6] = 0;
		a[o + 7] = 0;
		a[o + 8] = s * sz;
		a[o + 9] = 0;
		a[o + 10] = c * sz;
		a[o + 11] = 0;
		a[o + 12] = x;
		a[o + 13] = y;
		a[o + 14] = z;
		a[o + 15] = 1;
		const t = b.n * 4;
		b.tint[t] = tint[0];
		b.tint[t + 1] = tint[1];
		b.tint[t + 2] = tint[2];
		b.tint[t + 3] = mode;
		b.n++;
	}
	put(name, x, y, z, rotY, scale, tint, mode, spinAngle = 0, stretch = 1, lenX = 1) {
		const e = this.batches.get(name);
		if (!e) return;
		if (!e.statics) {
			this.write(e, x, y, z, rotY, scale * lenX, scale * stretch, scale, tint, mode);
			return;
		}
		for (const b of this.lod ? e.lows : e.statics)
			this.write(b, x, y, z, rotY, scale * lenX, scale * stretch, scale, tint, mode);
		for (const b of e.spins) this.write(b, x, y, z, rotY, scale * lenX, scale * stretch, scale, tint, mode);
	}
	writeSmoke(x, y, z, phase, size = 1) {
		this.write(this.smoke, x, y, z, 0, size, size, size, [phase, 0, 0, 0], 0);
	}
	end() {
		for (const e of this.batches.values()) {
			const list = e.statics ? [...e.statics, ...e.lows, ...e.spins] : [e];
			for (const b of list) {
				b.mesh.count = b.n;
				b.mesh.instanceMatrix.needsUpdate = true;
				b.attr.needsUpdate = true;
			}
		}
		for (const b of [this.skirt, this.glow, this.beam, this.ring, this.smoke]) {
			b.mesh.count = b.n;
			b.mesh.instanceMatrix.needsUpdate = true;
			b.attr.needsUpdate = true;
		}
		this.shadowDirty = true;
	}

	render(time) {
		this.time = time;
		this.material.userData.uTime.value = this.reduced ? 0 : time;
		this.waterMat.uniforms.uTime.value = time;
		this.smokeMat.uniforms.uMotion.value = this.reduced ? 0 : 1;
		this.setClouds(time);
		const camDist = this.camera.position.length();
		this.scene.fog.near = camDist * 0.95 + 18; this.scene.fog.far = camDist * 1.0 + 170;
		this.waterMat.uniforms.uFogNear.value = this.scene.fog.near; this.waterMat.uniforms.uFogFar.value = this.scene.fog.far;
		this.shadowTick = (this.shadowTick || 0) + 1;
		if (this.shadowDirty && this.shadowTick % (this.shadowEvery || 1) === 0) {
			this.renderer.shadowMap.needsUpdate = true;
			this.shadowDirty = false;
		}
		this.renderer.render(this.scene, this.camera);
	}
	info() {
		const i = this.renderer.info;
		return {
			calls: i.render.calls,
			triangles: i.render.triangles,
			geometries: i.memory.geometries,
			textures: i.memory.textures,
		};
	}
}
