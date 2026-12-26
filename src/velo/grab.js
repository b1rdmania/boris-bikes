// The grab itself: an arm goes out, the phone comes along, it is held up for a moment and dropped in the bucket with the others.
// The rider's skeleton does the reaching (src/hero.js calls pose() and after()). From the saddle, where only hands on the bars are drawn, her real arm takes the place of one of them.
import * as THREE from 'three';
import { clamp, damp } from '../data.js';
import { SIDE, turn, FLAT, mixGrip } from '../hero/body.js';
import { INDEX } from '../hero/rig.js';
import { OWN } from '../hero/acts.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const ease = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Seconds after the fingers close: drawn in, looked at, over the bucket, let go, back on the bars. */
export const T = { in: .3, look: 1.05, over: 1.35, drop: 1.42, home: 1.8 };
const SHORTEST = .2, LONGEST = .9, ARM = .5;
const OPEN = { ...FLAT, thumb: [-.35, -.2, 0, 0] };
const SHUT = { thumb: [.12, .15, .3, 0], index: [-.06, .12, .8, 0], middle: [-.06, .1, .8, 0], ring: [-.04, .16, .8, 0], little: [.04, .3, .8, 0] };
const PALM = [9.2, .5, -3.5]; // where a phone lies, in the hand's own numbers (rig.js)
const PARTS = ['clav', 'arm', 'elbow', 'fore', 'twist', 'hand', ...['thumb', 'index', 'middle', 'ring', 'little'].flatMap(f => [1, 2, 3].map(i => f + i))];

/** What was on it at the time. */
const SCREENS = [
  ['#1f6f54', 'Mum', '04:12', 'call'], ['#f4f4f1', 'Work', '214 unread', 'list'], ['#20232b', 'Podcast', 'Episode 341', 'call'], ['#dfeadb', 'Your bus', '2 min', 'list'],
];
function screen([bg, title, note, kind]) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), dark = kind === 'list';
  c.width = 144; c.height = 296;
  g.fillStyle = bg; g.fillRect(0, 0, 144, 296);
  g.textAlign = 'center'; g.fillStyle = dark ? '#16181c' : '#fff';
  g.font = '700 27px system-ui'; g.fillText(title, 72, 62);
  g.font = '600 18px system-ui'; g.fillText(note, 72, 90);
  if (kind === 'call') { g.fillStyle = '#ffffff33'; g.beginPath(); g.arc(72, 156, 36, 0, 7); g.fill(); g.fillStyle = '#e5382c'; g.beginPath(); g.arc(72, 246, 24, 0, 7); g.fill(); } else for (let i = 0; i < 4; i++) { g.fillStyle = i ? '#00000018' : '#2f7de1'; g.beginPath(); g.roundRect(12, 114 + i * 42, 120, 32, 8); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Grab {
  constructor(citrus) {
    this.c = citrus;
    this.bike = citrus.bike;
    this.hero = citrus.bike.hero;
    this.on = null;
    this.haul = [];
    this.wobble = 0;
    this.sunk = V(0, OWN.sink, 0);
    this.body = new THREE.BoxGeometry(.074, .15, .0085);
    this.face = new THREE.PlaneGeometry(.067, .141).translate(0, 0, .0046);
    this.shell = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: .8 });
    this.lit = SCREENS.map(s => new THREE.MeshBasicMaterial({ map: screen(s), toneMapped: false }));
    this.dead = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: .15 });
    if (this.hero) this.hero.extra = this;
  }

  phone(n) {
    const m = new THREE.Group(), f = new THREE.Mesh(this.face, this.lit[n % this.lit.length]);
    m.add(new THREE.Mesh(this.body, this.shell), f);
    m.face = f;
    m.traverse(o => { o.castShadow = false; });
    return m;
  }

  /** Reach for q's phone. done() is called when the fingers close on it. */
  start(q, done) {
    if (this.on) return false;
    const at = this.local(q), side = at.x < 0 ? 'L' : 'R';
    this.on = { q, done, side, m: side === 'L' ? -1 : 1, t: 0, c: -1, at, moved: 0, home: this.hero?.body.Q('hand' + side).clone() };
    return true;
  }

  /** The phone in somebody's right hand, in the frame of the bike. */
  local(q) {
    const M = this.c.traffic.people.crowd.bonesOf(q.row), o = 22 * 12, k = q.scale, w = k * q.wide, x = M[o + 3] * w, y = M[o + 7] * k, z = M[o + 11] * w, c = Math.cos(q.yaw), s = Math.sin(q.yaw);
    this.bike.root.updateWorldMatrix(true, false);
    return this.bike.root.worldToLocal(V(q.x + c * x - s * z, q.y + y, q.z + s * x + c * z));
  }

  /** Before the bike moves. */
  step(dt, I) {
    if (this.wobble > 0) { this.wobble -= dt; I.steer = clamp((I.steer || 0) + this.sway * Math.sin((.75 - this.wobble) * 15) * .55 * Math.max(0, this.wobble), -1, 1); } // one hand on the bars
    this.tidy(dt);
    const g = this.on;
    if (!g) return;
    g.t += dt;
    if (g.c >= 0) { if (g.t - g.c > T.drop && g.held) this.drop(g); if (g.t - g.c > T.home) this.stop(); return; }
    if (g.q.gone || this.c.left) return this.stop();
    if (g.q.down) return this.close(g); // rode into them: it comes along as they go over
    g.at = this.local(g.q);
    const b = this.bike, dx = g.q.x - b.pos.x, dz = g.q.z - b.pos.z, wide = Math.min(Math.abs(g.at.x) - .8, Math.abs(Math.cos(b.yaw) * dx + Math.sin(b.yaw) * dz) - .95); // close, but not into them
    if (wide > 0 && g.moved < .5) { // leans over to them
      const k = Math.min(wide, 1.3 * dt), to = { x: b.pos.x + Math.cos(b.yaw) * k * g.m, z: b.pos.z + Math.sin(b.yaw) * k * g.m };
      if (!this.c.streets.resolve(to, .4)) { b.pos.x = to.x; b.pos.z = to.z; g.moved += k; }
    }
    if ((g.t > SHORTEST && g.at.z > -.4) || g.t > LONGEST) this.close(g);
  }

  close(g) {
    g.c = g.t;
    g.from = g.at.clone();
    g.held = this.phone(this.c.count);
    this.bike.root.add(g.held);
    this.wobble = .75;
    this.sway = -g.m; // away from them first
    g.done();
  }

  /** Lets go over the bucket. */
  drop(g) {
    const h = g.held, head = this.bike.head, n = this.haul.length, r = i => Math.sin((n + 1) * (12.9 + i * 7.7)) * .5;
    g.held = null;
    this.bike.root.updateWorldMatrix(true, true);
    head.attach(h);
    const row = Math.floor(n / 5) % 3, slot = V(-.125 + (n % 5) * .0625 + r(1) * .012, 1.068 + Math.floor(n / 15) * .03, -.672 + row * .055), lie = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.38 + r(2) * .2, r(3) * .7, r(4) * .5));
    this.haul.push({ owner: g.q, mesh: h, t: 0, p: h.position.clone(), q: h.quaternion.clone(), slot, lie });
  }

  /** The bucket holds what the bag holds. */
  tidy(dt) {
    const bag = this.c.bag;
    for (const h of this.haul) {
      if (h.t < 1) {
        h.t = Math.min(1, h.t + dt / .17);
        h.mesh.position.lerpVectors(h.p, h.slot, h.t); h.mesh.position.y = h.p.y + (h.slot.y - h.p.y) * h.t * h.t;
        h.mesh.quaternion.slerpQuaternions(h.q, h.lie, h.t);
        if (h.t === 1) this.c.sound.thud(.12);
      }
      const b = bag.find(b => b.owner === h.owner);
      if (!b) h.mesh.removeFromParent(); else if (b.bricked) h.mesh.face.material = this.dead;
      h.gone = !b;
    }
    this.haul = this.haul.filter(h => !h.gone);
    const g = this.on;
    if (g?.held && !bag.some(b => b.owner === g.q)) { g.held.removeFromParent(); g.held = null; }
  }

  stop() {
    if (this.on?.held) this.drop(this.on);
    this.on = null;
    this.show(false);
  }

  /** Bends the pose of the rider before the skeleton is worked out. All in the frame of the bike. */
  pose(P, own) {
    const g = this.on;
    if (!g || !this.hero) return;
    const { side: s, m } = g, k = 'hand' + s, H = SIDE[s], sink = own ? this.sunk : V(), c = g.c < 0 ? -1 : g.t - g.c, B = this.hero.body;
    const out = c < 0 ? ease(0, SHORTEST, g.t) : 1, back = ease(.05, T.in, c), over = ease(T.look, T.over, c), home = ease(T.drop, T.home, c);
    const want = c < 0 ? g.at.clone() : g.from.clone().setZ(g.from.z + Math.min(c, .1) * Math.max(0, this.bike.v)); // the hand stays with them for an instant, the bike does not
    want.add(sink);
    const lean = out * (1 - back);
    if (!own) { P.chest.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.05 * lean, -m * .45 * lean, -m * .34 * lean))); P.head.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.2, -m * .95, 0, 'YXZ')), lean * .85); }
    const look = back * (1 - over); if (!own && look > 0) P.head.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.5, -m * .12, 0, 'YXZ')), look * .7);
    const from = B.p[INDEX['arm' + s]], dir = want.clone().sub(from), far = dir.length(); dir.normalize();
    const aim = (centre, fingers, palm, grip, pole) => { const q = turn(H.d, H.n, fingers, palm); return { p: centre.clone().sub(H.pt(...PALM).sub(H.pt(0, 0, 0)).applyQuaternion(q)), q, grip, pole }; };
    const reach = aim(from.clone().addScaledVector(dir, Math.min(far, ARM + .1)), dir, V(-m * .55, -.25, -.8), c < 0 ? OPEN : SHUT, V(m * .5, -.8, .5));
    const hold = aim(V(m * .12, 1.41, -.36).add(sink), V(-m, .08, -.25), V(m * .05, .3, 1), SHUT, V(m * .7, -.8, .2));
    const bin = aim(V(m * .03, 1.275, -.6).add(sink), V(-m * .3, -.45, -.85), V(-m * .25, -1, .2), mixGrip(SHUT, OPEN, ease(T.drop - .06, T.drop + .04, c)), V(m * .8, -.4, .3));
    const mix = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), pole: a.pole.clone().lerp(b.pole, t), grip: mixGrip(a.grip, b.grip, t) });
    const rest = { ...P[k], q: P[k].q || g.home }; if (own) rest.p = rest.p.clone().add(sink);
    let h = mix(rest, reach, out);
    if (back) h = mix(h, hold, back);
    if (over) h = mix(h, bin, over);
    if (home) h = mix(h, rest, home);
    P[k] = { ...h, lift: (P[k].lift || 0) * (1 - out) + .12 * lean };
  }

  /** Once it is worked out: the phone goes where the hand is. */
  after(own) {
    const g = this.on;
    this.show(!!g && own);
    if (!g) return;
    const B = this.hero.body, H = SIDE[g.side], q = B.Q('hand' + g.side), p = B.carry('hand' + g.side, H.pt(...PALM));
    if (own) { // her shoulders have been let down since (stoop() in hero.js), and the hand with them
      const b = B.bones[INDEX['hand' + g.side]]; b.updateWorldMatrix(true, false); this.bike.root.updateWorldMatrix(true, false);
      this.sunk.copy(B.p[INDEX['hand' + g.side]]).sub(this.bike.root.worldToLocal(b.getWorldPosition(V())));
      p.sub(this.sunk);
    }
    if (!g.held) return;
    const y = H.t.clone().applyQuaternion(q), z = H.n.clone().applyQuaternion(q), x = V().crossVectors(y, z), k = ease(0, .1, g.t - g.c);
    g.held.position.lerpVectors(g.from, p, k);
    g.held.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }

  /** From the saddle: her own arm on the side that reaches, the usual hand and sleeve on the other. */
  show(on) {
    const { hands, arms } = this.bike, s = this.on?.side, left = s === 'L';
    if (on) this.arm ??= { L: this.cut('L'), R: this.cut('R') };
    if (this.arm) for (const k of ['L', 'R']) if (this.arm[k]) this.arm[k].visible = on && k === s;
    const half = (g, first) => { const n = g.index?.count; if (n) on ? g.setDrawRange(first ? 0 : n / 2, n / 2) : g.setDrawRange(0, Infinity); };
    half(hands.geometry, left); // the right hand comes first in the one, the left sleeve in the other
    half(arms.geometry, !left);
  }

  cut(s) {
    const f = this.hero.L.play?.[0];
    if (!f) return null;
    const g = f.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, kind = g.attributes.kind, ix = g.index, ok = new Set(PARTS.map(p => INDEX[p + s])), out = [];
    const mine = v => { if (kind.getX(v) > 1.5) return false; let k = 0; for (let j = 0; j < 4; j++) if (ok.has(si.getComponent(v, j))) k += sw.getComponent(v, j); return k > .04; };
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (mine(a) && mine(b) && mine(c)) out.push(a, b, c); }
    const l = new THREE.BufferGeometry(); Object.assign(l.attributes, g.attributes); l.setIndex(out); l.morphAttributes = g.morphAttributes; l.morphTargetsRelative = g.morphTargetsRelative;
    const m = new THREE.SkinnedMesh(l, f.material);
    if (g.morphAttributes.position) m.morphTargetInfluences = this.hero.body.morph;
    m.frustumCulled = false; m.receiveShadow = true; m.visible = false;
    this.bike.root.add(m); m.bind(this.hero.skel, new THREE.Matrix4());
    return m;
  }

  /** From the saddle she glances at them. */
  glance(cam, dt) {
    const g = this.on, to = g && this.hero?.own && (g.c < 0 || g.t - g.c < .16) ? -Math.atan2(g.at.x, Math.max(.5, -g.at.z)) * .5 : 0;
    this.turned = damp(this.turned || 0, clamp(to, -.55, .55), to ? 11 : 6, dt);
    if (Math.abs(this.turned) > .002) cam.rotateOnWorldAxis(UP, this.turned);
  }
}
