// The world page: replay clock, tile picking, labels, header/timeline/card UI, and the frame loop.
// The page markup is rendered by React (src/pages/World.tsx); this file finds its parts by `data-w`
// attributes. Public view only: a tapped tile shows its project name and day, nothing else.
import { Raycaster, Vector2, Vector3 } from 'three';
import { loadModels } from './models.js';
import { buildWorld, roadPiece, riverPiece } from './design.js';
import { Scene3D } from './scene.js';
import { CameraRig } from './camera.js';
import { toCell, key as cellKey } from './hexgrid.js';
import { countLabel, dayLabel } from './headline.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;
const easeOutBack = (x, c = 1.5) => { const t = x - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const WEEK = 7;
const DROP = .55; // days a tile takes to land
const LIFT_TODAY = .32, LIFT_PICK = .22;
const TODAY_GLOW = [.95, .55, .16], PICK_GLOW = [.75, .92, 1], TODAY_BEAM = [1, .72, .3];
const FAR_BEAM_DIST = 26; // beams grow with camera distance so they still show from the overview
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, text, parent, className = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (className) e.className = className; if (parent) parent.append(e); return e; };

const LABEL_CLASS = 'absolute left-0 top-0 flex items-baseline gap-1.5 whitespace-nowrap rounded-full border border-content bg-surface px-2 py-px text-[11px] font-bold text-content shadow-md transition-opacity will-change-transform md:px-2.5 md:text-xs';
const LABEL_COUNT_CLASS = 'font-normal tabular-nums text-content-muted';
const PICK_LABEL_CLASS = LABEL_CLASS.replace('bg-surface ', 'bg-content ').replace('text-content ', 'text-surface ');
const LABEL_GAP = 3;
// the big designed places are labelled from the overview; small projects only once you are closer
const BIG_PLACES = new Set(['workbench', 'bullpen', 'vivisualizer', 'kgeng-dev', 'overpour', 'matchamap']);
const SMALL_LABEL_DIST = 48;

// Starts the world inside `root`. `data` is the saved map in replay order:
//   { first: 'YYYY-MM-DD', days, names: [region id per project], cells: [[q, r]], lake: [[q, r]], ships: [[dayIndex, projectIndex]] }
// `urls` locates the packed models. Resolves once the first frame is drawn; `destroy()` releases everything.
export async function mountWorld(root, { data, urls }) {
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

  // ---------- history ----------
  const perDay = Array(DAYS).fill(0), seen = Array(DAYS).fill(0);
  data.ships.forEach(s => perDay[s[0]]++);
  const ships = data.ships.map(([day, p], i) => ({ i, day, p, t: i ? day + ++seen[day] / (perDay[day] + 2) * .88 : 0 }));
  const world = buildWorld({ cells: data.cells, lake: data.lake }, ships, data.names);
  const tiles = world.tiles;
  const projects = data.names.map((name, p) => ({ p, name, ships: ships.filter(s => s.p === p) }));
  const reduced = () => reducedQuery.matches;
  await new Promise(resolve => setTimeout(resolve, 0)); // two shorter tasks instead of one long one, so taps get through
  if (signal.aborted) return { destroy() {} };
  const S = new Scene3D({ canvas: $('c'), models, atlas, world, reduced: reduced() });
  // compile the shaders off the main thread where the browser can, so the first frame does not block it
  await S.renderer.compileAsync(S.scene, S.camera).catch(() => undefined);
  if (signal.aborted) { S.renderer.dispose(); S.renderer.forceContextLoss(); return { destroy() {} }; }
  let scrub = false, t = DAYS, playing = false, pick = null, follow = true, last = 0, raf = 0, dirty = true, stepClock = 0, sdfKey = '', frames = 0, beamScale = -1;
  const rig = new CameraRig(S.camera, $('c'), { onUserMove: () => { follow = false; $('reset').dataset.show = '1'; }, onTap: (x, y) => tapAt(x, y) });
  const today = () => clamp(Math.ceil(t) - 1, 0, DAYS - 1);
  const countAt = list => { let n = 0; while (n < list.length && list[n].t <= t) n++; return n; };
  const tileHeight = tile => { let h = .15; for (const p of tile.props) { const parts = models[p.m]; if (parts) h = Math.max(h, p.y + p.s * p.sy * Math.max(...parts.map(q => q.max ? q.max[1] : 1))); else h = Math.max(h, .3); } return Math.min(h, 9); };
  for (const tile of tiles) tile.height = tileHeight(tile);
  const byKey = new Map(tiles.map(c => [c.key, c]));
  const bounds = $('c').parentElement;

  // ---------- frame the land that exists ----------
  const VW = () => bounds.clientWidth, VH = () => bounds.clientHeight;
  const portrait = () => VW() < VH();
  function landBounds() {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0;
    for (const tile of tiles) if (ships[tile.i].t <= t) { n++; x0 = Math.min(x0, tile.x); x1 = Math.max(x1, tile.x); z0 = Math.min(z0, tile.z); z1 = Math.max(z1, tile.z); }
    if (!n) return { x: 0, z: 0, rx: 3, rz: 3 };
    // on a phone the coast may run a little off the edges so the land fills the screen
    const pad = portrait() ? -0.4 : 2.4;
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, rx: Math.max(3.5, (x1 - x0) / 2 + pad), rz: Math.max(3.5, (z1 - z0) / 2 + pad) };
  }
  function frame(snap = false) {
    const b = landBounds();
    const pitch = portrait() ? 68 * DEG : 52 * DEG;
    const dist = rig.fitFor(b.rx, b.rz, pitch);
    rig.setGoal({ x: b.x, z: b.z, dist: Math.max(15, dist), pitch }, snap);
    rig.maxDist = Math.max(60, rig.fitFor(world.bounds.maxX - world.bounds.minX >> 1, 24, 58 * DEG) * 1.12);
  }
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    S.renderer.setPixelRatio(dpr); S.renderer.setSize(VW(), VH(), false);
    rig.inset.top = $('hud').getBoundingClientRect().height + 8; rig.inset.bottom = $('foot').getBoundingClientRect().height + 8;
    rig.size(VW(), VH()); if (follow) frame(true); sizeBars(); dirty = true;
  }

  // ---------- one function writes every instance for time t ----------
  const sixty = Math.PI / 3;
  function refresh() {
    const day = today(), n = tiles.length, present = new Uint8Array(n), landed = new Uint8Array(n);
    const motionless = reduced() || (!playing && !scrub);
    const beam = clamp(rig.dist / FAR_BEAM_DIST, 1, 3.4);
    for (const tile of tiles) { const s = ships[tile.i]; present[tile.i] = s.t <= t ? 1 : 0; landed[tile.i] = present[tile.i] && (motionless || (t - s.t) / DROP > .6) ? 1 : 0; }
    S.begin();
    for (const tile of tiles) {
      if (!present[tile.i]) continue;
      const s = ships[tile.i], age = motionless ? 1.5 : (t - s.t) / DROP, a = clamp(age, 0, 1);
      const isToday = s.day === day, isPick = pick && pick.i === tile.i;
      const lift = (isToday ? (tile.shallow ? .85 : LIFT_TODAY) : 0) + (isPick ? LIFT_PICK : 0);
      const e = easeOutBack(a, 1.0), dy = tile.i === 0 ? 0 : (1 - e) * 7;
      const topY = tile.elev + lift + dy;
      // the ground: grass, a road piece that fits the neighbours that exist, or the river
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
        // the chosen tile: a cool ring of light and a beam, unlike the warm light of today's tiles
        S.write(S.glow, tile.x, topY + .07, tile.z, 0, 1.45, 1, 1.45, PICK_GLOW, 1);
        S.write(S.beam, tile.x, topY, tile.z, 0, beam * .8, beam * 1.4, beam * .8, PICK_GLOW, 1);
        S.write(S.ring, tile.x, topY + .09, tile.z, 0, 1, 1, 1, [1.4, 1.5, 1.6], 1);
      }
      if (isToday && age > .35) {
        // building site: scaffolding, a pennant, a warm light on the ground and a tall beam you can see from afar
        const pa = clamp((age - .35) / .5, 0, 1), sc = easeOutBack(pa, 2);
        S.write(S.glow, tile.x, topY + .05, tile.z, 0, 1.15 + beam * .12, 1, 1.15 + beam * .12, TODAY_GLOW, 1);
        S.write(S.beam, tile.x, topY, tile.z, 0, beam * .6 * sc, beam * sc, beam * .6 * sc, TODAY_BEAM, 1);
        if (pa > 0) { S.put('building_scaffolding', tile.x, topY, tile.z, (tile.i % 6) * sixty, (portrait() ? 1.4 : 1.2) * sc, [1, 1, 1], 0); S.put('banner', tile.x + .62, topY, tile.z - .5, (tile.i * 1.7) % 6.28, .8 * sc, [1, 1, 1], 0); }
        continue;
      }
      // props travel with the tile and settle with a small pop as it lands
      const pop = easeOutBack(clamp((age - .1) / .75, 0, 1), 1.6);
      if (age < .1) continue;
      for (let k = 0; k < tile.props.length; k++) {
        const p = tile.props[k], sc = p.s * pop;
        S.put(p.m, tile.x + p.x, topY + p.y, tile.z + p.z, p.rot, sc, p.tint || [1, 1, 1], 0, 0, p.sy, p.lx);
        if (p.smoke && a >= 1 && !(tile.shallow)) { const sm = p.smoke, c = Math.cos(p.rot), si = Math.sin(p.rot), ox = (c * sm[0] + si * sm[2]) * p.s, oz = (-si * sm[0] + c * sm[2]) * p.s; for (let m = 0; m < 3; m++) S.writeSmoke(tile.x + p.x + ox, topY + p.y + sm[1] * p.s, tile.z + p.z + oz, ((tile.i * 0.37 + k * 0.21 + m / 3) % 1), 1.0 + p.s * .3); }
      }
    }
    S.end();
    // water: nearest land per texel, only rebuilt when the set of landed tiles changes
    const k = landed.join('');
    if (k !== sdfKey) { sdfKey = k; S.updateSdf(landed); }
    beamScale = beam; dirty = false;
  }

  // ---------- picking ----------
  const ray = new Raycaster(), ndc = new Vector2();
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
  function tapAt(x, y) {
    const tile = tileAtScreen(x, y);
    if (tile) showTile(ships[tile.i]); else if (pick) hideTile();
    if (!$('stats').hidden) toggleStats(false);
  }
  function showTile(s) { setPlaying(false); toggleStats(false); pick = s; render(); $('what').focus({ preventScroll: true }); dirty = true; }
  function hideTile() { pick = null; $('card').hidden = true; dirty = true; }
  function render() {
    if (!pick) return; const P = projects[pick.p], k = countAt(P.ships);
    $('card').hidden = false; put('what', P.name); put('info', fmt(pick.day)); put('allName', P.name); put('allCount', String(k));
    put('name', P.name); put('pcount', String(k)); const box = $('list'); box.textContent = ''; box.scrollTop = 0;
    const ol = el('ol', '', box, 'mx-auto max-w-2xl px-4 pb-10');
    for (const s of P.ships.slice(0, k).reverse()) el('li', fmt(s.day), ol, 'border-b border-border py-3 text-sm');
  }
  $('all').onclick = () => { $('project').hidden = false; $('back').focus({ preventScroll: true }); };
  const leave = () => { $('project').hidden = true; $('all').focus({ preventScroll: true }); };
  $('back').onclick = leave; $('close').onclick = hideTile;

  // ---------- labels: every named project carries its name and number; the chosen tile's place is named too ----------
  // unnamed land has no label. Where labels would collide, the project with more changes keeps its place.
  const labels = projects.filter(P => nameOf(P.p) !== 'unnamed').map(P => { const d = el('div', '', $('labels'), LABEL_CLASS); el('b', P.name, d); const n = el('i', '', d, LABEL_COUNT_CLASS); return { P, d, n, count: 0 }; });
  const pickLabel = el('div', '', $('labels'), PICK_LABEL_CLASS); el('b', '', pickLabel); el('i', '', pickLabel, 'font-normal tabular-nums');
  const anchorLift = P => (nameOf(P.p) === 'vivisualizer' ? 1.0 : 1.5);
  const v3 = new Vector3();
  const overlaps = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 4 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + LABEL_GAP;
  function placeLabels() {
    const fade = clamp((rig.dist - 22) / 14, 0, 1), candidates = [];
    for (const L of labels) {
      const present = L.P.ships.filter(s => s.t <= t);
      L.count = present.length;
      const tooFar = !BIG_PLACES.has(nameOf(L.P.p)) && rig.dist > SMALL_LABEL_DIST;
      const opacity = tooFar ? 0 : pick ? (pick.p === L.P.p ? 0 : .35 * fade) : fade;
      if (!present.length || opacity <= 0) { L.d.style.opacity = 0; continue; }
      const lt = tiles[world.regions[L.P.p].labelTile], near = ships[lt.i].t <= t ? lt : present.map(s => tiles[s.i]).reduce((a, b) => Math.hypot(a.x - lt.x, a.z - lt.z) < Math.hypot(b.x - lt.x, b.z - lt.z) ? a : b);
      v3.set(near.x, Math.max(0, near.elev) + anchorLift(L.P), near.z).project(S.camera);
      L.w = L.d.offsetWidth || 90; L.h = L.d.offsetHeight || 22;
      L.x = clamp((v3.x * .5 + .5) * VW(), L.w / 2 + 6, VW() - L.w / 2 - 6); L.y = (-v3.y * .5 + .5) * VH(); L.opacity = opacity;
      const txt = String(L.count); if (L.n.textContent !== txt) L.n.textContent = txt;
      candidates.push(L);
    }
    // biggest project first; a label that would overlap one already placed moves up or down, or is hidden
    const placed = [], step = 22 + LABEL_GAP;
    for (const L of candidates.sort((a, b) => b.count - a.count)) {
      const baseY = L.y; let fits = false;
      for (const shift of [0, -1, 1, -2, 2]) { L.y = baseY + shift * step; if (placed.every(o => !overlaps(L, o))) { fits = true; break; } }
      L.d.style.opacity = fits ? L.opacity : 0;
      if (fits) { placed.push(L); L.d.style.transform = `translate(${L.x}px, ${L.y}px) translate(-50%, -100%)`; }
    }
    if (pick) {
      const tile = tiles[pick.i], P = projects[pick.p]; v3.set(tile.x, tile.elev + tile.height + .8, tile.z).project(S.camera);
      const x = (v3.x * .5 + .5) * VW(), y = (-v3.y * .5 + .5) * VH(); const hw = (pickLabel.offsetWidth || 90) / 2 + 6; pickLabel.style.opacity = 1; pickLabel.style.transform = `translate(${clamp(x, hw, VW() - hw)}px, ${clamp(y, 40, VH() - 40)}px) translate(-50%, -100%)`;
      pickLabel.firstChild.textContent = P.name; pickLabel.lastChild.textContent = String(countAt(P.ships));
    } else pickLabel.style.opacity = 0;
  }

  // ---------- header, stats, timeline ----------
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
  function setT(v) { t = clamp(v, 0, DAYS); dirty = true; if (follow) frame(); drawText(); drawBars(); }
  function setPlaying(on) {
    playing = on; dirty = true; $('playIcon').setAttribute('d', on ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2l13 8-13 8z'); $('play').setAttribute('aria-label', on ? 'pause' : 'play');
    if (!on) return; toggleStats(false); if (pick) hideTile(); if (t >= DAYS) setT(0); follow = true; delete $('reset').dataset.show; last = performance.now(); stepClock = 0;
  }
  function advance(dt) {
    if (!playing) return;
    if (reduced()) { stepClock += dt; if (stepClock > .6) { stepClock = 0; setT(Math.floor(t) + 1); } } else setT(t + dt / dayLength(Math.min(DAYS - 1, Math.floor(t))));
    if (t >= DAYS) setPlaying(false);
  }
  function toggleStats(on) { $('stats').hidden = !on; $('top').setAttribute('aria-expanded', on); }
  $('top').onclick = () => toggleStats($('stats').hidden);
  $('play').onclick = () => setPlaying(!playing);
  $('reset').onclick = () => { follow = true; rig.setGoal({ yaw: 0 }); frame(); delete $('reset').dataset.show; };
  listen(window, 'keydown', e => { if (e.key === 'Escape') { if (!$('project').hidden) leave(); else if (pick) hideTile(); else toggleStats(false); } });
  const T = $('track'); const scrubTo = e => { const r = T.getBoundingClientRect(); setT((e.clientX - r.left) / r.width * DAYS); };
  listen(T, 'pointerdown', e => { T.setPointerCapture(e.pointerId); scrub = true; setPlaying(false); if (pick) hideTile(); scrubTo(e); });
  listen(T, 'pointermove', e => { if (scrub) scrubTo(e); });
  for (const n of ['pointerup', 'pointercancel']) listen(T, n, () => { if (scrub) { scrub = false; dirty = true; setT(Math.ceil(t)); } });
  $('range').max = DAYS; listen($('range'), 'input', e => { setPlaying(false); if (pick) hideTile(); setT(+e.target.value); });
  listen(reducedQuery, 'change', () => { rig.reduced = reduced(); S.reduced = reduced(); S.waterMat.uniforms.uMotion.value = reduced() ? 0 : 1; dirty = true; });
  rig.reduced = reduced();

  // ---------- frame loop ----------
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
    // used by the browser checks
    debug: { look: (x, z, dist, yaw = 0, pitch = 40) => { follow = false; rig.setGoal({ x, z, dist, yaw: yaw * DEG, pitch: pitch * DEG }, true); dirty = true; }, S, rig, world, ships, tiles, setT, setPlaying, showTile, hideTile, frame, get t() { return t; }, get frames() { return frames; }, tileAtScreen, loadMs: performance.now() - t0, tapAt },
  };
}
