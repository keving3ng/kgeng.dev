const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAP_SLOP = 8, TAP_MS = 350;
const FIT_STEPS = 24, MAX_FIT = 900, FIT_MARGIN = 1.04;

export class CameraRig {
  constructor(camera, element, { onUserMove, onTap }) {
    this.camera = camera; this.el = element; this.onUserMove = onUserMove; this.onTap = onTap;
    this.target = { x: 0, z: 0 }; this.goal = { x: 0, z: 0 };
    this.yaw = 0; this.pitch = 52 * DEG; this.dist = 90;
    this.goalYaw = this.yaw; this.goalPitch = this.pitch; this.goalDist = this.dist;
    this.minDist = 9; this.maxDist = 140; this.limit = 24; this.inset = { top: 0, bottom: 0 };
    this.pointers = new Map(); this.gesture = null; this.reduced = false;
    const el = element;
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('pointerup', e => this.up(e)); el.addEventListener('pointercancel', e => this.up(e, true));
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoomBy(Math.exp(e.deltaY * (e.ctrlKey ? .01 : .0014))); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  size(w, h) { this.w = w; this.h = h; this.camera.aspect = w / h; this.updateOffset(); }
  updateOffset() {
    const { top, bottom } = this.inset, shift = (top - bottom) / 2;
    this.camera.setViewOffset(this.w, this.h, 0, -shift, this.w, this.h); this.camera.updateProjectionMatrix();
  }
  fitRect({ x, z, rx, rz }, pitch) {
    const halfV = Math.tan(this.camera.fov * DEG / 2), halfH = halfV * this.camera.aspect;
    const freeV = halfV * Math.max(160, this.h - this.inset.top - this.inset.bottom) / this.h;
    const sp = Math.sin(pitch), cp = Math.cos(pitch);
    const slope = (dist, along) => along * sp / (dist - along * cp);
    const centred = dist => {
      let lo = -rz, hi = rz;
      for (let i = 0; i < FIT_STEPS; i++) { const mid = (lo + hi) / 2; if (slope(dist, rz - mid) > -slope(dist, -rz - mid)) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    };
    const fits = dist => {
      const shift = centred(dist), near = rz - shift;
      return dist > near * cp + this.minDist && slope(dist, near) <= freeV && rx / (dist - near * cp) <= halfH;
    };
    let lo = this.minDist, hi = MAX_FIT;
    for (let i = 0; i < FIT_STEPS; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    return { x, z: z + centred(hi), dist: hi * FIT_MARGIN };
  }
  setGoal({ x, z, dist, yaw, pitch }, snap = false) {
    if (x !== undefined) { this.goal.x = x; this.goal.z = z; }
    if (dist !== undefined) this.goalDist = clamp(dist, this.minDist, this.maxDist);
    if (yaw !== undefined) this.goalYaw = yaw; if (pitch !== undefined) this.goalPitch = pitch;
    if (snap) { this.target.x = this.goal.x; this.target.z = this.goal.z; this.dist = this.goalDist; this.yaw = this.goalYaw; this.pitch = this.goalPitch; }
  }
  zoomBy(f) { this.goalDist = clamp(this.goalDist * f, this.minDist, this.maxDist); this.onUserMove(); }
  clampGoal() { const r = Math.hypot(this.goal.x, this.goal.z); if (r > this.limit) { this.goal.x *= this.limit / r; this.goal.z *= this.limit / r; } this.goalPitch = clamp(this.goalPitch, 24 * DEG, 74 * DEG); }
  panBy(dxPx, dyPx) {
    const k = this.goalDist * Math.tan(this.camera.fov * DEG / 2) * 2 / this.h, c = Math.cos(this.goalYaw), s = Math.sin(this.goalYaw);
    const sx = -dxPx * k, sz = -dyPx * k / Math.max(.35, Math.sin(this.goalPitch));
    this.goal.x += sx * c + sz * s; this.goal.z += -sx * s + sz * c; this.clampGoal(); this.onUserMove();
  }
  down(e) {
    this.el.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), button: e.button, shift: e.shiftKey || e.ctrlKey });
    this.gesture = this.pointers.size === 1 ? { moved: false, start: performance.now() } : { moved: true, pinch: this.spread() };
  }
  spread() { const [a, b] = [...this.pointers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  move(e) {
    const p = this.pointers.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (this.pointers.size === 1) {
      if (!this.gesture.moved && Math.hypot(p.x - p.sx, p.y - p.sy) < TAP_SLOP) return;
      this.gesture.moved = true;
      if (p.button === 2 || p.shift) this.panBy(dx, dy);
      else { this.goalYaw -= dx * .0062; this.goalPitch += dy * .0042; this.clampGoal(); this.onUserMove(); }
    } else if (this.pointers.size === 2) {
      const now = this.spread(); if (this.gesture.pinch > 0 && now > 0) this.zoomBy(this.gesture.pinch / now); this.gesture.pinch = now;
      this.panBy(dx / 2, dy / 2);
    }
  }
  up(e, cancelled) {
    const p = this.pointers.get(e.pointerId); this.pointers.delete(e.pointerId);
    if (p && this.gesture && !this.gesture.moved && !cancelled && this.pointers.size === 0 && performance.now() - p.t < TAP_MS) this.onTap(e.clientX, e.clientY);
    if (this.pointers.size === 0) this.gesture = null;
  }
  update(dt) {
    const k = this.reduced ? 1 : 1 - Math.exp(-dt * 5.5);
    this.target.x += (this.goal.x - this.target.x) * k; this.target.z += (this.goal.z - this.target.z) * k;
    this.dist += (this.goalDist - this.dist) * k; this.yaw += (this.goalYaw - this.yaw) * k; this.pitch += (this.goalPitch - this.pitch) * k;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.camera.position.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, .3 + sp * this.dist, this.target.z + Math.cos(this.yaw) * cp * this.dist);
    this.camera.lookAt(this.target.x, .3, this.target.z);
  }
}
