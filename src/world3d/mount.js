import { Raycaster, Vector2, Vector3 } from 'three';
import { loadModels } from './models.js';
import { buildWorld, roadPiece, riverPiece } from './design.js';
import { Scene3D, SEA_LEVEL } from './scene.js';
import { CameraRig } from './camera.js';
import { toCell, key as cellKey } from './hexgrid.js';
import { countLabel, dayLabel } from './headline.js';
import { marksFor } from './marks.js';
import { boxOf, placeLabel } from './labels.js';
import { mooringFor, sailTowards } from './moorings.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;
const easeOutBack = (x, c = 1.5) => { const t = x - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const WEEK = 7;
const DROP = .55;
const MARK_SCALE = 1.5, MARK_BESIDE = .8;
const TAP_REACH = 24, FAR_ZOOM = 90, FLY_MIN = 26, FLY_PITCH = 44 * DEG, KEY_PAN = 60, KEY_ZOOM = 1.2;
const SMALL_ISLAND = 60;
const LIFT_TODAY = .32, LIFT_PICK = .22;
const TODAY_GLOW = [.95, .55, .16], PICK_GLOW = [.75, .92, 1], TODAY_BEAM = [1, .72, .3];
const FAR_BEAM_DIST = 26;
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, text, parent, className = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (className) e.className = className; if (parent) parent.append(e); return e; };

const LABEL_CLASS = 'absolute left-0 top-0 flex items-baseline gap-1.5 whitespace-nowrap rounded-full border border-content bg-surface px-2 py-px text-[11px] font-bold text-content shadow-md transition-opacity will-change-transform md:px-2.5 md:text-xs';
const PLACE_CLASS = 'flex min-h-11 w-full items-center justify-between gap-3 text-left hover:underline';
const LABEL_COUNT_CLASS = 'hidden font-normal sm:inline tabular-nums text-content-muted';
const PICK_LABEL_CLASS = LABEL_CLASS.replace('bg-surface ', 'bg-content ').replace('text-content ', 'text-surface ');
const PHONE_WIDTH = 640, PHONE_LABELS = 8, SMALL_LABEL_DIST = 70;

export async function mountWorld(root, { data, urls, onProject }) {
  const ac = new AbortController();
  const { signal } = ac;
  const $ = id => root.querySelector(`[data-w="${id}"]`);
  const put = (id, s) => { const node = $(id); if (node.textContent !== s) node.textContent = s; };
  const listen = (target, type, fn, opts) => target.addEventListener(type, fn, { ...opts, signal });

  const t0 = performance.now();
  const { models, atlas } = await loadModels(urls);
  if (signal.aborted) return { destroy() {} };

  const DAYS = data.days;
  const fmt = d => dayLabel(data.first, d);
  const nameOf = p => data.names[p];

  const perDay = Array(DAYS).fill(0), seen = Array(DAYS).fill(0);
  data.ships.forEach(s => perDay[s[0]]++);
  const ships = data.ships.map(([day, p], i) => ({ i, day, p, t: i ? day + ++seen[day] / (perDay[day] + 2) * .88 : 0 }));
  const world = buildWorld({ cells: data.cells, lake: data.lake }, ships, data.names);
  const tiles = world.tiles;
  const projects = data.names.map((name, p) => ({ p, name, ships: ships.filter(s => s.p === p) }));
  const reduced = () => reducedQuery.matches;
  await new Promise(resolve => setTimeout(resolve, 0));
  if (signal.aborted) return { destroy() {} };
  const S = new Scene3D({ canvas: $('c'), models, atlas, world, reduced: reduced() });
  await S.renderer.compileAsync(S.scene, S.camera).catch(() => undefined);
  if (signal.aborted) { S.renderer.dispose(); S.renderer.forceContextLoss(); return { destroy() {} }; }
  let scrub = false, t = DAYS, playing = false, pick = null, follow = true, raf = 0, dirty = true, stepClock = 0, sdfKey = '', frames = 0, beamScale = -1;
  const rig = new CameraRig(S.camera, $('c'), { onUserMove: () => { follow = false; $('reset').dataset.show = '1'; }, onTap: (x, y) => tapAt(x, y) });
  const today = () => clamp(Math.ceil(t) - 1, 0, DAYS - 1);
  const countAt = list => { let n = 0; while (n < list.length && list[n].t <= t) n++; return n; };
  const tileHeight = tile => { let h = .15; for (const p of tile.props) { const parts = models[p.m]; if (parts) h = Math.max(h, p.y + p.s * p.sy * Math.max(...parts.map(q => q.max ? q.max[1] : 1))); else h = Math.max(h, .3); } return Math.min(h, 9); };
  for (const tile of tiles) tile.height = tileHeight(tile);
  const marks = marksFor(ships, perDay, i => !tiles[i].landmark && !tiles[i].shallow);
  for (const [i, mark] of marks) {
    const tile = tiles[i];
    const beside = tile.landmark ? MARK_BESIDE : 0;
    tile.props = [...(tile.landmark ? tile.props : []), { m: mark.model, x: beside, z: beside, y: 0, rot: 0, s: MARK_SCALE, sy: 1, lx: 1 }];
    tile.height = mark.model === 'balloon' ? 9 : 5.6;
  }
  const byKey = new Map(tiles.map(c => [c.key, c]));
  const lakeKeys = new Set(world.lake.map(c => c.key));
  const bounds = $('c').parentElement;

  const VW = () => bounds.clientWidth, VH = () => bounds.clientHeight;
  const portrait = () => VW() < VH();
  function landBounds() {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0;
    for (const tile of tiles) if (ships[tile.i].t <= t) { n++; x0 = Math.min(x0, tile.x); x1 = Math.max(x1, tile.x); z0 = Math.min(z0, tile.z); z1 = Math.max(z1, tile.z); }
    if (!n) return { x: 0, z: 0, rx: 3, rz: 3 };
    const pad = portrait() ? -3 : 2.4;
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, rx: Math.max(3.5, (x1 - x0) / 2 + pad), rz: Math.max(3.5, (z1 - z0) / 2 + pad) };
  }
  function frame(snap = false) {
    const b = landBounds();
    const pitch = portrait() ? 68 * DEG : 52 * DEG;
    const fit = rig.fitRect(b, pitch), w = world.bounds;
    const whole = rig.fitRect({ x: 0, z: 0, rx: (w.maxX - w.minX) / 2 + 3, rz: (w.maxZ - w.minZ) / 2 + 3 }, pitch);
    rig.maxDist = Math.max(60, whole.dist) * 1.1;
    rig.limit = Math.hypot(w.maxX, w.maxZ);
    rig.setGoal({ x: fit.x, z: fit.z, dist: Math.max(15, fit.dist), pitch }, snap);
  }
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    S.renderer.setPixelRatio(dpr); S.renderer.setSize(VW(), VH(), false);
    rig.inset.top = $('hud').getBoundingClientRect().height + 8; rig.inset.bottom = $('foot').getBoundingClientRect().height + 8;
    rig.size(VW(), VH()); if (follow) frame(true); sizeBars(); panelState = ''; for (const L of labels) L.w = 0; labelView = ''; dirty = true;
  }

  const sixty = Math.PI / 3;
  let boatDay = -1, boatTiles = -1, berths = [];
  const boats = projects.map(() => null);
  function findBerths(day, present, isLand) {
    const taken = [];
    return projects.map(P => {
      if (!P.ships.some(s => present[s.i] && s.day > day - WEEK)) return null;
      const berth = mooringFor(P.ships.filter(s => present[s.i]).map(s => tiles[s.i]), isLand, world.center, taken);
      if (berth) taken.push(berth);
      return berth;
    });
  }
  function refresh() {
    const day = today(), n = tiles.length, present = new Uint8Array(n), landed = new Uint8Array(n);
    const motionless = reduced() || (!playing && !scrub);
    const beam = clamp(rig.dist / FAR_BEAM_DIST, 1, 3.4);
    for (const tile of tiles) { const s = ships[tile.i]; present[tile.i] = s.t <= t ? 1 : 0; landed[tile.i] = present[tile.i] && (motionless || (t - s.t) / DROP > .6) ? 1 : 0; }
    const shown = present.reduce((sum, on) => sum + on, 0);
    S.begin();
    for (const tile of tiles) {
      if (!present[tile.i]) continue;
      const s = ships[tile.i], age = motionless ? 1.5 : (t - s.t) / DROP, a = clamp(age, 0, 1);
      const isToday = s.day === day, isPick = pick && pick.i === tile.i;
      const lift = (isToday ? (tile.shallow ? .85 : LIFT_TODAY) : 0) + (isPick ? LIFT_PICK : 0);
      const e = easeOutBack(a, 1.0), dy = tile.i === 0 ? 0 : (1 - e) * 7;
      const topY = tile.elev + lift + dy;
      let model = 'hex_grass', rot = 0;
      if (tile.ground === 'river') { const piece = riverPiece(tile.river); if (piece) { model = piece.model; rot = piece.rot; } }
      else if (tile.ground === 'road') {
        let mask = 0; for (const edge of tile.roadEdges) { const nb = tile.nb[edge]; if (nb && present[nb.i]) mask |= 1 << edge; }
        if (!mask) { const first = [...tile.roadEdges][0]; if (first !== undefined) mask = 1 << first; }
        const piece = roadPiece(mask); if (piece) { model = piece.model; rot = piece.rot; }
      }
      S.put(model, tile.x, topY, tile.z, rot, 1, tile.tint, 1);
      const skirtTop = topY - 1, h = Math.min(skirtTop - (-1.4), tile.elev + lift + .4);
      if (h > .02) S.write(S.skirt, tile.x, skirtTop, tile.z, 0, 1, h, 1, tile.skirt, 2);
      if (isPick && age > .35) {
        S.write(S.glow, tile.x, topY + .07, tile.z, 0, 1.45, 1, 1.45, PICK_GLOW, 1);
        S.write(S.beam, tile.x, topY, tile.z, 0, beam * .8, beam * 1.4, beam * .8, PICK_GLOW, 1);
        S.write(S.ring, tile.x, topY + .09, tile.z, 0, 1, 1, 1, [1.4, 1.5, 1.6], 1);
      }
      if (isToday && age > .35) {
        const pa = clamp((age - .35) / .5, 0, 1), sc = easeOutBack(pa, 2);
        S.write(S.glow, tile.x, topY + .05, tile.z, 0, 1.15 + beam * .12, 1, 1.15 + beam * .12, TODAY_GLOW, 1);
        S.write(S.beam, tile.x, topY, tile.z, 0, beam * .6 * sc, beam * sc, beam * .6 * sc, TODAY_BEAM, 1);
        if (pa > 0 && !marks.has(tile.i)) { S.put('building_scaffolding', tile.x, topY, tile.z, (tile.i % 6) * sixty, (portrait() ? 1.4 : 1.2) * sc, [1, 1, 1], 0); S.put('banner', tile.x + .62, topY, tile.z - .5, (tile.i * 1.7) % 6.28, .8 * sc, [1, 1, 1], 0); }
        if (!marks.has(tile.i)) continue;
      }
      const pop = easeOutBack(clamp((age - .1) / .75, 0, 1), 1.6);
      if (age < .1) continue;
      for (let k = 0; k < tile.props.length; k++) {
        const p = tile.props[k], sc = p.s * pop;
        S.put(p.m, tile.x + p.x, topY + p.y, tile.z + p.z, p.rot, sc, p.tint || [1, 1, 1], 0, p.sy, p.lx);
        if (p.smoke && a >= 1 && !(tile.shallow)) { const sm = p.smoke, c = Math.cos(p.rot), si = Math.sin(p.rot), ox = (c * sm[0] + si * sm[2]) * p.s, oz = (-si * sm[0] + c * sm[2]) * p.s; for (let m = 0; m < 3; m++) S.writeSmoke(tile.x + p.x + ox, topY + p.y + sm[1] * p.s, tile.z + p.z + oz, ((tile.i * 0.37 + k * 0.21 + m / 3) % 1), 1.0 + p.s * .3); }
      }
    }
    const isLand = k => { const tile = byKey.get(k); return tile ? present[tile.i] === 1 : lakeKeys.has(k); };
    const isLandAt = (x, z) => isLand(cellKey(...toCell(x + world.center.x, z + world.center.z)));
    const covered = berths.some(berth => berth && isLandAt(berth.x, berth.z));
    if (boatDay !== day || covered || (boatTiles !== shown && !playing)) { boatDay = day; boatTiles = shown; berths = findBerths(day, present, isLand); }
    berths.forEach((berth, p) => {
      if (!berth) { boats[p] = null; return; }
      boats[p] = motionless ? berth : sailTowards(berth, boats[p], isLandAt);
      S.put('boat', boats[p].x, SEA_LEVEL - .04, boats[p].z, (p * 1.3) % 6.28, 1.5, [1, 1, 1], 0);
    });
    S.end();
    const k = landed.join('');
    if (k !== sdfKey) { sdfKey = k; S.updateSdf(landed); }
    beamScale = beam; dirty = false;
  }

  const ray = new Raycaster(), ndc = new Vector2(), v3 = new Vector3();
  function tileAtScreen(px, py) {
    const box = bounds.getBoundingClientRect();
    ndc.set((px - box.left) / VW() * 2 - 1, -((py - box.top) / VH()) * 2 + 1); ray.setFromCamera(ndc, S.camera);
    const o = ray.ray.origin, d = ray.ray.direction, c = world.center;
    const start = Math.max(0, rig.dist - 60);
    for (let s = 0; s < 1000; s++) {
      const dist = start + s * .12, x = o.x + d.x * dist, y = o.y + d.y * dist, z = o.z + d.z * dist;
      if (y < -.75) return null;
      const [q, r] = toCell(x + c.x, z + c.z), tile = byKey.get(cellKey(q, r));
      if (tile && ships[tile.i].t <= t && y <= tile.elev + (tile.height || .2) + .05) return tile;
    }
    return null;
  }
  function screenOf(x, y, z) {
    v3.set(x, y, z).project(S.camera);
    return { x: (v3.x * .5 + .5) * VW(), y: (-v3.y * .5 + .5) * VH() };
  }
  function nearestTile(px, py) {
    const box = bounds.getBoundingClientRect();
    let best = null, reach = TAP_REACH;
    for (const tile of tiles) {
      if (ships[tile.i].t > t) continue;
      const at = screenOf(tile.x, tile.elev, tile.z), d = Math.hypot(at.x + box.left - px, at.y + box.top - py);
      if (d < reach) { reach = d; best = tile; }
    }
    return best;
  }
  function labelAt(px, py) {
    const inside = r => px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
    return labels.find(L => +L.d.style.opacity > 0 && inside(L.d.getBoundingClientRect()));
  }
  function flyNear(tile, radius = 0) {
    follow = false; $('reset').dataset.show = '1';
    rig.setGoal({ x: tile.x, z: tile.z, dist: Math.max(FLY_MIN, rig.fitRect({ x: 0, z: 0, rx: radius, rz: radius }, FLY_PITCH).dist), pitch: FLY_PITCH });
  }
  function flyTo(P) {
    const present = P.ships.filter(s => s.t <= t);
    if (!present.length) return;
    const centre = { x: 0, z: 0 };
    for (const s of present) { centre.x += tiles[s.i].x / present.length; centre.z += tiles[s.i].z / present.length; }
    flyNear(centre, Math.sqrt(present.length) * 1.2);
    showTile(present[present.length - 1]);
  }
  function flyToMark(i) { flyNear(tiles[i]); showTile(ships[i]); }
  function listPlaces() {
    const list = $('places'); list.replaceChildren();
    const row = (name, detail, go) => {
      const button = el('button', '', el('li', '', list), PLACE_CLASS);
      el('span', name, button); el('span', detail, button, 'tabular-nums text-content-muted');
      button.onclick = () => { go(); returnTo = 'top'; };
    };
    projects.map(P => [P, countAt(P.ships)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).forEach(([P, n]) => row(P.name, String(n), () => flyTo(P)));
    for (const [i, mark] of [...marks].sort((a, b) => a[0] - b[0])) if (ships[i].t <= t) row(mark.text, fmt(ships[i].day), () => flyToMark(i));
  }
  function tapAt(x, y) {
    const named = labelAt(x, y);
    if (named) { flyTo(named.P); return; }
    const tile = tileAtScreen(x, y) ?? nearestTile(x, y);
    if (tile && VW() < PHONE_WIDTH && rig.dist > FAR_ZOOM) flyNear(tile);
    if (tile) showTile(ships[tile.i]); else if (pick) hideTile();
    if (!$('stats').hidden) toggleStats(false);
  }
  function showTile(s) { setPlaying(false); toggleStats(false); pick = s; render(); $('what').focus({ preventScroll: true }); dirty = true; }
  let returnTo = 'c';
  function hideTile() { if ($('card').contains(document.activeElement)) $(returnTo).focus({ preventScroll: true }); returnTo = 'c'; pick = null; $('card').hidden = true; dirty = true; }
  function render() {
    if (!pick) return; const P = projects[pick.p], k = countAt(P.ships);
    $('card').hidden = false; put('what', P.name); put('info', [fmt(pick.day), marks.get(pick.i)?.text].filter(Boolean).join(', ')); put('allName', P.name); put('allCount', String(k));
    put('name', P.name); put('pcount', String(k)); $('list').scrollTop = 0;
    onProject(nameOf(P.p), k);
  }
  $('all').onclick = () => { $('project').hidden = false; $('back').focus({ preventScroll: true }); };
  const leave = () => { $('project').hidden = true; $('all').focus({ preventScroll: true }); };
  $('back').onclick = leave; $('close').onclick = hideTile;

  const labels = projects.filter(P => nameOf(P.p) !== 'unnamed').map(P => { const d = el('div', '', $('labels'), LABEL_CLASS); el('b', P.name, d); const n = el('i', '', d, LABEL_COUNT_CLASS); return { P, d, n, count: 0 }; });
  const pickLabel = el('div', '', $('labels'), PICK_LABEL_CLASS); el('b', '', pickLabel); el('i', '', pickLabel, 'font-normal tabular-nums');
  const land = { shown: -1, places: [], landmarks: [] };
  const landmarkTiles = tiles.filter(tile => tile.landmark || marks.has(tile.i));
  const lagoon = world.lake.map(c => ({ x: c.x, y: 0, z: c.z }));
  const cornersOf = (list, height) => {
    const xs = list.map(p => p.x), zs = list.map(p => p.z), x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, z0 = Math.min(...zs) - 1, z1 = Math.max(...zs) + 1;
    return [[x0, 0, z0], [x1, 0, z0], [x0, 0, z1], [x1, 0, z1], [(x0 + x1) / 2, height, (z0 + z1) / 2]];
  };
  const landmarkCorners = tile => [[-1, 0, 0], [1, 0, 0], [0, 0, 1], [0, tile.height, 0]].map(([x, y, z]) => [tile.x + x, tile.elev + y, tile.z + z]);
  function readShown() {
    const shown = countAt(ships); if (land.shown === shown) return;
    land.shown = shown;
    land.places = labels.map(L => {
      const own = L.P.ships.filter(s => s.t <= t).map(s => tiles[s.i]); L.count = own.length;
      if (!own.length) return null;
      return { corners: cornersOf(own, Math.max(...own.map(tile => tile.elev + (tile.landmark ? tile.height : 0)))), centre: [own.reduce((sum, c) => sum + c.x, 0) / own.length, 0, own.reduce((sum, c) => sum + c.z, 0) / own.length] };
    });
    land.landmarks = landmarkTiles.filter(tile => ships[tile.i].t <= t).map(landmarkCorners);
    if (lagoon.length) land.landmarks.push(cornersOf(lagoon, 0));
  }
  const projected = corners => boxOf(corners.map(c => screenOf(...c)));
  let panels = [], panelState = '', labelView = '';
  function measurePanels() {
    const state = [pick?.i, $('card').hidden, $('reset').dataset.show].join();
    if (state === panelState) return;
    panelState = state;
    labelView = '';
    const shown = ['back-link', 'top', 'bar', ...($('reset').dataset.show ? ['reset'] : []), ...($('card').hidden ? [] : ['card'])];
    const box = bounds.getBoundingClientRect();
    panels = shown.map(id => $(id)).map(node => node.getBoundingClientRect())
      .map(r => ({ left: r.left - box.left, right: r.right - box.left, top: r.top - box.top, bottom: r.bottom - box.top }));
  }
  function ownerAt(px, py) {
    v3.set(px / VW() * 2 - 1, 1 - py / VH() * 2, .5).unproject(S.camera).sub(S.camera.position);
    if (v3.y >= 0) return null;
    const reach = -S.camera.position.y / v3.y;
    const [q, r] = toCell(S.camera.position.x + v3.x * reach + world.center.x, S.camera.position.z + v3.z * reach + world.center.z), tile = byKey.get(cellKey(q, r));
    return tile && ships[tile.i].t <= t ? tile.p : null;
  }
  function placeLabels() {
    measurePanels();
    const view = [...S.camera.matrixWorld.elements.map(n => n.toFixed(3)), t, pick?.i, VW(), VH()].join();
    if (view === labelView) return;
    labelView = view;
    readShown();
    const fade = clamp((rig.dist - 22) / 14, 0, 1), width = VW(), height = VH(), placed = [...panels];
    const landmarks = land.landmarks.map(projected);
    const order = labels.map((L, id) => ({ L, id })).sort((a, b) => b.L.count - a.L.count);
    for (const [rank, { L, id }] of order.entries()) {
      const place = land.places[id];
      const tooFar = width < PHONE_WIDTH && rank >= PHONE_LABELS && rig.dist > SMALL_LABEL_DIST;
      const opacity = tooFar ? 0 : pick ? (pick.p === L.P.p ? 0 : .35 * fade) : fade;
      const centre = place && screenOf(...place.centre), onScreen = centre && centre.x > 0 && centre.x < width && centre.y > 0 && centre.y < height;
      if (!onScreen || opacity <= 0) { L.d.style.opacity = 0; continue; }
      const txt = String(L.count); if (L.n.textContent !== txt) { L.n.textContent = txt; L.w = 0; }
      if (!L.w) { L.w = L.d.offsetWidth || 90; L.h = L.d.offsetHeight || 22; }
      const at = placeLabel({ id: L.P.p, w: L.w, h: L.h, centre, land: projected(place.corners), small: L.count < SMALL_ISLAND, spot: L.spot }, { placed, landmarks, ownerAt, width, height });
      L.d.style.opacity = at ? opacity : 0; L.spot = at?.spot;
      if (at) { placed.push(at.box); L.d.style.transform = `translate(${at.x}px, ${at.bottom}px) translate(-50%, -100%)`; }
    }
    if (pick) {
      const tile = tiles[pick.i], P = projects[pick.p]; v3.set(tile.x, tile.elev + tile.height + .8, tile.z).project(S.camera);
      const x = (v3.x * .5 + .5) * VW(), y = (-v3.y * .5 + .5) * VH(); const hw = (pickLabel.offsetWidth || 90) / 2 + 6; pickLabel.style.opacity = 1; pickLabel.style.transform = `translate(${clamp(x, hw, VW() - hw)}px, ${clamp(y, 40, VH() - 40)}px) translate(-50%, -100%)`;
      pickLabel.firstChild.textContent = P.name; pickLabel.lastChild.textContent = String(countAt(P.ships));
    } else pickLabel.style.opacity = 0;
  }

  const daysText = n => n + (n === 1 ? ' day' : ' days');
  function drawText() {
    const d = today(), counts = Array(DAYS).fill(0), n = countAt(ships); for (let i = 0; i < n; i++) counts[ships[i].day]++;
    const best = Math.max(...counts); let e = counts[d] ? d : d - 1, streak = 0; while (e >= 0 && counts[e]) { streak++; e--; }
    let run = 0, bestRun = 0; for (let i = 0; i <= d; i++) { run = counts[i] ? run + 1 : 0; bestRun = Math.max(bestRun, run); }
    put('date', fmt(d)); put('count', countLabel(counts[d])); put('total', String(n)); put('streak', daysText(streak)); put('bestStreak', daysText(bestRun));
    put('best', best ? best + ', ' + fmt(counts.indexOf(best)) : '0'); put('week', String(counts.slice(Math.max(0, d - WEEK + 1), d + 1).reduce((a, b) => a + b, 0)));
    $('range').value = t <= 0 ? 0 : d + 1; $('range').setAttribute('aria-valuetext', fmt(d) + ', ' + countLabel(counts[d]));
  }
  const css = name => getComputedStyle(root).getPropertyValue(name).trim() || '#888';
  let barW = 0, barH = 0, dprBars = 1; const maxDay = Math.max(...perDay);
  function sizeBars() { const c = $('bars'), b = c.getBoundingClientRect(); dprBars = Math.min(devicePixelRatio || 1, 2); barW = b.width; barH = b.height; c.width = Math.round(barW * dprBars); c.height = Math.round(barH * dprBars); drawBars(); }
  function drawBars() {
    const g = $('bars').getContext('2d'), w = barW / DAYS, base = barH - 17; g.setTransform(dprBars, 0, 0, dprBars, 0, 0); g.clearRect(0, 0, barW, barH);
    const future = css('--color-border'), past = css('--color-content-muted'), now = css('--color-content');
    for (let d = 0; d < DAYS; d++) { const h = perDay[d] ? 3 + (base - 10) * perDay[d] / maxDay : 2; g.fillStyle = t <= d ? future : d === today() ? now : past; g.fillRect(d * w + .5, base - h, Math.max(1, w - 1.2), h); }
    g.fillStyle = past; g.font = '600 11px ui-monospace, monospace'; g.textAlign = 'left'; g.fillText(fmt(0), 0, barH - 2); g.textAlign = 'right'; g.fillText(fmt(DAYS - 1), barW, barH - 2);
    const x = clamp(t * w, 5, barW - 5); g.fillStyle = now; g.fillRect(x - 1.5, 4, 3, base - 2); g.beginPath(); g.arc(x, 5, 5, 0, 7); g.fill();
  }
  const dayLength = d => perDay[d] ? .8 + Math.min(1.5, perDay[d] * .05) : .16;
  function setT(v) { t = clamp(v, 0, DAYS); dirty = true; if (follow) frame(); drawText(); drawBars(); if (!$('stats').hidden) listPlaces(); }
  function setPlaying(on) {
    playing = on; dirty = true; $('playIcon').setAttribute('d', on ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2l13 8-13 8z'); $('play').setAttribute('aria-label', on ? 'pause' : 'play');
    if (!on) return; toggleStats(false); if (pick) hideTile(); if (t >= DAYS) setT(0); follow = true; delete $('reset').dataset.show; stepClock = 0;
  }
  function advance(dt) {
    if (!playing) return;
    if (reduced()) { stepClock += dt; if (stepClock > .6) { stepClock = 0; setT(Math.floor(t) + 1); } } else setT(t + dt / dayLength(Math.min(DAYS - 1, Math.floor(t))));
    if (t >= DAYS) setPlaying(false);
  }
  function toggleStats(on) { if (on) { setPlaying(false); listPlaces(); } else if ($('stats').contains(document.activeElement)) $('top').focus({ preventScroll: true }); $('stats').hidden = !on; $('top').setAttribute('aria-expanded', on); }
  $('top').onclick = () => toggleStats($('stats').hidden);
  $('play').onclick = () => setPlaying(!playing);
  $('reset').onclick = () => { follow = true; rig.setGoal({ yaw: 0 }); frame(); delete $('reset').dataset.show; };
  listen(window, 'keydown', e => { if (e.key === 'Escape') { if (!$('project').hidden) leave(); else if (pick) hideTile(); else toggleStats(false); } });
  const keyMoves = { ArrowLeft: () => rig.panBy(KEY_PAN, 0), ArrowRight: () => rig.panBy(-KEY_PAN, 0), ArrowUp: () => rig.panBy(0, KEY_PAN), ArrowDown: () => rig.panBy(0, -KEY_PAN), '+': () => rig.zoomBy(1 / KEY_ZOOM), '=': () => rig.zoomBy(1 / KEY_ZOOM), '-': () => rig.zoomBy(KEY_ZOOM) };
  listen($('c'), 'keydown', e => { if (keyMoves[e.key] && !e.metaKey && !e.ctrlKey) { e.preventDefault(); keyMoves[e.key](); } });
  const T = $('track'); const scrubTo = e => { const r = T.getBoundingClientRect(); setT((e.clientX - r.left) / r.width * DAYS); };
  listen(T, 'pointerdown', e => { T.setPointerCapture(e.pointerId); scrub = true; setPlaying(false); if (pick) hideTile(); scrubTo(e); });
  listen(T, 'pointermove', e => { if (scrub) scrubTo(e); });
  for (const n of ['pointerup', 'pointercancel']) listen(T, n, () => { if (scrub) { scrub = false; dirty = true; setT(Math.ceil(t)); } });
  $('range').max = DAYS; listen($('range'), 'input', e => { setPlaying(false); if (pick) hideTile(); setT(+e.target.value); });
  listen(reducedQuery, 'change', () => { rig.reduced = reduced(); S.reduced = reduced(); S.waterMat.uniforms.uMotion.value = reduced() ? 0 : 1; dirty = true; });
  rig.reduced = reduced();

  let visible = !document.hidden, clock = 0, lastFrame = performance.now();
  listen(document, 'visibilitychange', () => { visible = !document.hidden; lastFrame = performance.now(); if (visible) loop(); });
  function loop() {
    if (!visible || signal.aborted) return; raf = requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(.1, (now - lastFrame) / 1000); lastFrame = now; clock += reduced() ? 0 : dt;
    advance(dt);
    const animating = playing && !reduced();
    const wantLod = rig.dist > (S.lod ? 30 : 36) ? 1 : 0; if (wantLod !== S.lod) { S.lod = wantLod; dirty = true; }
    if (Math.abs(clamp(rig.dist / FAR_BEAM_DIST, 1, 3.4) - beamScale) > .05) dirty = true;
    S.shadowEvery = playing ? 4 : 1;
    if (dirty || animating) refresh();
    rig.update(dt); S.render(clock); placeLabels(); frames++;
  }
  const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(bounds);
  listen(window, 'orientationchange', () => setTimeout(resize, 200));
  resize(); frame(true); setT(DAYS); refresh(); drawText(); rig.update(1); S.render(0); loop();
  root.dataset.ready = '1';

  return {
    destroy() {
      ac.abort(); cancelAnimationFrame(raf); resizeObserver.disconnect();
      S.renderer.dispose(); S.renderer.forceContextLoss();
    },
    debug: { look: (x, z, dist, yaw = 0, pitch = 40) => { follow = false; rig.setGoal({ x, z, dist, yaw: yaw * DEG, pitch: pitch * DEG }, true); dirty = true; }, S, rig, world, ships, tiles, setT, setPlaying, showTile, hideTile, frame, get t() { return t; }, get frames() { return frames; }, tileAtScreen, loadMs: performance.now() - t0, tapAt },
  };
}
