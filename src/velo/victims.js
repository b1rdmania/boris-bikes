// People whose phone has gone: they pat their pockets, run after you, shout, and give up.
import * as THREE from 'three';
import { clamp, damp, angleTo } from '../data.js';
import * as R from './rules.js';

const STARE = .75; // seconds before it sinks in

export class Victims {
  constructor(citrus) {
    this.c = citrus;
    this.people = citrus.traffic.people;
    this.v = new THREE.Vector3();
    const { ui } = citrus, b = this.bubble = document.createElement('div');
    b.style.cssText = 'position:absolute;left:0;top:0;display:none;max-width:210px;padding:6px 11px;border-radius:12px;background:#fff;color:#141414;font-weight:700;font-size:15px;line-height:1.25;text-align:center;pointer-events:none';
    ui.root.prepend(b); // under everything else
    const riding = ui.riding.bind(ui), walk = this.people.walk.bind(this.people);
    ui.riding = on => { riding(on); if (!on) b.style.display = 'none'; };
    this.people.walk = (p, dt, d) => p.angry ? this.run(p, dt) : walk(p, dt, d);
  }

  rob(q) {
    q.angry = { t: 0, line: q.n };
    q.twist = clamp(angleTo(q.yaw, Math.atan2(this.c.bike.pos.x - q.x, q.z - this.c.bike.pos.z)), -.6, .6); // the tug
    this.last = q;
    q.shout = '';
  }

  /** Gives the arms something else to do, without a jump. The left one keeps its coffee. */
  arms(q, R, L) {
    const s = q.s0;
    if (s.R === R && (L === undefined || s.L === L)) return;
    q.back = { t: 0, m: this.people.crowd.bonesOf(q.row).slice() };
    q.R = s.R = R;
    if (L !== undefined && !['coffee', 'bag', 'push', 'umbrella'].includes(s.L)) q.L = s.L = L;
  }

  /** In place of the original's walk, while it lasts. */
  run(q, dt) {
    const a = q.angry, S = this.people.s, B = this.c.bike.pos, dx = B.x - q.x, dz = B.z - q.z;
    a.t += dt;
    if (a.t < STARE) { q.v = damp(q.v, 0, 9, dt); q.nod = .45; q.up = 1; q.shout = ''; return; } // still looking at a phone
    if (a.t < R.OWNER.pat) { this.arms(q, 'pocket', 'pocket'); q.shout = R.pick(R.SHOUT.pat, q.n); }
    else this.arms(q, null, null);
    const running = a.t > R.OWNER.pat && a.t < R.OWNER.pat + R.OWNER.run;
    if (running) q.shout = R.pick(R.SHOUT.run, q.n + Math.floor((a.t - R.OWNER.pat) / 3));
    else if (a.t > R.OWNER.pat) q.shout = R.pick(R.SHOUT.done, q.n);
    if (a.t > R.OWNER.pat + R.OWNER.run + 3.5) return this.calm(q);
    if (q.mode === 'sit') return; // shouts from the bench
    if (q.mode !== 'chase') { if (q.at) q.at = null; q.over = 0; q.mode = 'chase'; q.until = 0; q.dg = 0; }
    q.yaw += clamp(angleTo(q.yaw, Math.atan2(dx, -dz)), -1, 1) * Math.min(1, 7 * dt);
    q.v = damp(q.v, running ? R.OWNER.speed : 0, running ? 3 : 5, dt);
    const to = { x: q.x + Math.sin(q.yaw) * q.v * dt, z: q.z - Math.cos(q.yaw) * q.v * dt };
    S.resolve(to, .27);
    q.x = to.x; q.z = to.z;
    if (S.surface(q.x, q.z) === 0) this.people.walkingOver.push(q); // traffic stops for them
  }

  /** Back to being a pedestrian: the original finds the nearest pavement for somebody whose friend has gone. */
  calm(q) {
    q.angry = null;
    q.shout = '';
    if (q.mode !== 'chase') return;
    q.mode = 'walk';
    q.lead = { gone: 1 };
    q.sp ??= 1.3;
    q.hop = 1;
    q.no = 12;
    q.how = undefined;
  }

  /** Has anyone caught up with the bike? */
  update(p) {
    for (const { owner: q } of [...this.c.bag]) {
      if (!q?.angry || q.gone || q.down || q.mode === 'sit' || q.angry.t < R.OWNER.pat) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) < R.OWNER.catch) { this.c.handBack(q); this.calm(q); }
    }
  }

  /** The bubble hangs over their head. From behind you it comes in at the side they are on. */
  speak(cam) {
    const q = this.last, b = this.bubble, v = this.v, w = innerWidth, h = innerHeight;
    if (!q?.shout || q.gone || !this.c.ui.on || Math.hypot(q.x - cam.position.x, q.z - cam.position.z) > 45) { b.style.display = 'none'; return; }
    v.set(q.x, q.y + 2.15, q.z).applyMatrix4(cam.matrixWorldInverse);
    const right = v.x > 0, behind = v.z > 0;
    v.applyMatrix4(cam.projectionMatrix);
    let x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
    if (behind || x < 0 || x > w) { x = right ? w - 130 : 130; y = h * .66; }
    if (b.textContent !== q.shout) b.textContent = q.shout;
    b.style.display = '';
    b.style.transform = `translate(${clamp(x, 115, w - 115).toFixed(0)}px,${clamp(y, Math.min(260, h * .5), h - 20).toFixed(0)}px) translate(-50%,-100%)`;
  }
}
