// Grand Theft Velo: a small satire about phones, on a Citrus. Everything Citrus does (src/citrus/) stays as it is; this adds the grab, the owners, the shop and the police.
// Lines outside this folder: src/main.js makes a Velo instead of a Citrus, src/hero.js lets the grab bend her arm, src/citrus/mode.js always starts on a Citrus, and the names in index.html and src/ui.js.
import { clamp, hash } from '../data.js';
import { model } from '../world.js';
import { single } from '../kit.js';
import { Citrus } from '../citrus/index.js';
import * as R from './rules.js';
import { Grab } from './grab.js';
import { Victims } from './victims.js';

const OFFICER = { start: 70, lost: 170, catch: 3.2, patience: 70 };
const KEY = '<kbd class="tap">E</kbd> ';

/** The loading screen passes the time. */
const box = globalThis.document?.querySelector('.load');
const tips = box && document.createElement('p');
let timer = 0;
if (tips) {
  let i = Math.floor(Math.random() * R.LOADING.length);
  const next = () => { tips.textContent = R.pick(R.LOADING, i++); };
  tips.setAttribute('aria-hidden', 'true');
  box.append(tips);
  next();
  timer = setInterval(next, 3500);
}

export class Velo extends Citrus {
  constructor(game) {
    super(game);
    this.trail = [];
    this.bag = [];
    this.heat = this.count = 0;
    Object.assign(this.score, { takings: 0, phones: 0, nicked: 0, ...this.score });
  }

  async start() {
    const on = await super.start();
    clearInterval(timer);
    if (!on || this.grab) return on;
    await this.hirePolice();
    this.victims = new Victims(this);
    this.grab = new Grab(this);
    return on;
  }

  async hirePolice() {
    const c = await model('police_car', 0, false);
    if (!c || c === 'later') return;
    this.car = single(c);
    this.car.visible = false;
    this.scene.add(this.car);
  }

  wrap() {
    super.wrap();
    const { bike } = this, ride = bike.update.bind(bike), look = bike.camera.bind(bike);
    bike.update = (dt, I, bus) => { this.grab?.step(dt, I); ride(dt, I, bus); };
    bike.camera = (cam, dt, I) => { look(cam, dt, I); if (!this.left) this.grab?.glance(cam, dt); this.victims?.speak(cam); };
  }

  menu() {
    super.menu();
    const { ui, score } = this, p = ui.panel;
    if (ui.tab === 'keys') { for (const li of p.querySelectorAll('.keys li')) if (li.lastChild.textContent.startsWith('Swap, leave')) li.lastChild.textContent = 'Snatch, swap, leave the bike or get back on'; }
    else if (ui.tab === 'ride') {
      for (const d of p.querySelectorAll('.row')) if (d.firstChild.textContent === 'Transport') d.remove(); // there is only the one
      for (const li of p.querySelectorAll('.stats li')) if (li.textContent.endsWith('docks used')) li.remove(); else if (li.textContent.endsWith('spent on Citrus')) li.lastChild.textContent = 'hire and fines';
      for (const [n, t] of [[score.phones, 'phones'], [R.money(this.net()), 'net']]) { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = n; li.append(b, t); p.querySelector('.stats').append(li); }
    } else if (ui.tab === 'about') {
      const note = document.createElement('p');
      note.textContent = 'Grand Theft Velo is a satirical spin-off of Boris Bikes by Terminum Labs. London and nearly everything in it is their work, credited below. Citrus is not a real company. Do not steal phones.';
      p.querySelector('section').prepend(note);
    }
  }

  update(dt, riding, off) {
    super.update(dt, riding, off);
    if (off) { this.target = null; this.grab?.stop(); }
    if (!this.left && !this.joust.on && this.grab) this.chase(dt, this.bike.pos); // during a joust the police wait
  }

  meter() {
    const { ride, ui } = this, lines = [`Net ${R.money(this.net())}`];
    if (this.left) return;
    if (this.bag.length) lines.push(this.bag[0].bricked ? 'Phones locked' : `Find My ${R.time(this.track)}`, `${this.bag.length} ${this.bag.length > 1 ? 'phones' : 'phone'} · ${R.money(R.worth(this.bag))}`);
    lines.push(ride.hacked ? 'Hacked. Free. Loud.' : `${Math.ceil(ride.battery)}% · ${R.money(R.fare(ride.t))}`);
    const text = lines.join('\n');
    if (text !== this.shown) ui.tripEl.textContent = this.shown = text;
  }

  net() { return R.round(this.score.takings - this.score.spent); }

  prompt() {
    this.target = this.grab && !this.joust.offer() ? this.mark() : null;
    if (this.target) this.ui.hint(KEY + 'Snatch the phone'); else super.prompt();
  }

  use() {
    if (this.left || !this.target) return super.use();
    this.snatch(this.target);
    return true;
  }

  receipt() {
    super.receipt();
    const li = document.createElement('li'), s = document.createElement('span');
    s.textContent = 'Net'; li.append(s, R.money(this.net()));
    this.ui.rec.querySelector('ul').append(li);
  }

  // ---- phones

  /** Somebody within reach who is looking at a phone and not at you. */
  mark() {
    const { bike } = this, p = bike.pos;
    if (this.grab.on || bike.v < R.GRAB_SPEED || !this.traffic.people.crowd?.material.visible) return null; // for a few seconds after loading, people are there but not drawn yet
    let best = null, bd = R.REACH;
    for (const q of this.traffic.people.p) {
      if (q.robbed || q.gone || q.down || q.from || q.guest || !q.has.includes('phone')) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  /** The arm goes out; the rest happens when the fingers close. */
  snatch(q) {
    if (!this.grab.start(q, () => this.got(q))) return;
    q.robbed = true;
    this.target = null;
  }

  got(q) {
    const n = ++this.count, got = R.phone(hash(q.n, n) * 97);
    q.has = q.has.filter(h => h !== 'phone'); // the hand stays where it was
    if (!this.bag.length) { this.track = R.FIND_MY; this.findFence(); }
    if (this.bag[0]?.bricked) got.value = 5;
    this.bag.push(got);
    got.owner = q;
    this.victims.rob(q);
    this.score.phones++;
    this.heat++;
    if (this.car && !this.officer) this.officer = { wait: 5, t: 0, at: null };
    this.sound.ping(1320, .12, .07);
    this.sound.thud(.2);
    this.ui.toast(`You have ${got.name}`, R.victim(q.R, n), `Take it to ${this.shop?.name ?? 'the shop'}`, 3800);
    this.ui.save();
  }

  findFence() {
    const { game, bike, props, streets } = this, p = bike.pos;
    const near = props.docks.filter(d => { const r = Math.hypot(d.x - p.x, d.z - p.z); return r > 300 && r < 900; });
    const d = near[Math.floor(Math.random() * near.length)], g = d && streets.nearest(d.x, d.z, 60, 6);
    if (!g) return;
    game.stop();
    const street = streets.names[streets.name[g.e] - 1] || d.name.split(',')[0];
    this.shop = { name: R.fence(street, this.count), x: g.x, z: g.z, check: 0 };
    game.route = game.path(p.x, p.z, g.x, g.z);
    game.beam.position.set(g.x, 0, g.z);
    game.beam.visible = true;
  }

  chase(dt, p) {
    this.victims.update(p);
    this.follow(dt, p);
    if (!this.bag.length) return;
    if (!this.bag[0].bricked && (this.track -= dt) <= 0) {
      this.bag = R.bricked(this.bag);
      this.ui.toast('Find My has found you', 'The phones are locked. They are worth a fiver each, for parts.', '', 4500);
    }
    const s = this.shop;
    if (!s || this.game.job) return;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    this.arrow(s, d);
    if ((s.check += dt) > 4) { s.check = 0; if (this.game.offRoute(p) > 45) this.game.route = this.game.path(p.x, p.z, s.x, s.z) || this.game.route; }
    if (d < 7) this.sell();
  }

  arrow(s, d) {
    const g = this.ui.goalEl, p = this.bike.pos, turn = Math.atan2(s.x - p.x, -(s.z - p.z)) - this.bike.camYaw;
    g.classList.toggle('off', !this.ui.on);
    g.classList.toggle('late', !!this.bag[0].bricked);
    g.querySelector('svg').style.transform = `rotate(${turn.toFixed(3)}rad)`;
    g.querySelector('b').textContent = s.name;
    g.querySelector('span').textContent = `${Math.round(d / 9.144) * 10} yards`;
    this.ui.gt = null; // the original remembers what it wrote here
  }

  sell() {
    const got = R.worth(this.bag), n = this.bag.length;
    this.score.takings = R.round(this.score.takings + got);
    this.empty();
    this.sound.found();
    this.ui.toast(`${R.money(got)} for ${n} ${n > 1 ? 'phones' : 'phone'}`, 'Cash, or the equivalent in American cereal.', `Net ${R.money(this.net())}, after bike hire`, 5000);
    this.ui.save();
  }

  /** The owner caught up on foot. */
  handBack(q) {
    const i = this.bag.findIndex(b => b.owner === q);
    if (i < 0) return;
    this.bag.splice(i, 1);
    if (!this.bag.length) this.empty();
    q.has = [...q.has, 'phone'];
    this.victims.arms(q, 'phone');
    this.sound.thud(.4);
    this.ui.toast('They took it back', R.pick(R.TAKEN_BACK, q.n), 'Ride faster next time', 4200);
    this.ui.save();
  }

  empty() { this.bag = []; this.shop = null; this.game.stop(); }

  // ---- the police, who follow exactly where you rode

  follow(dt, p) {
    const T = this.trail, last = T[T.length - 1];
    if (last && Math.hypot(last.x - p.x, last.z - p.z) > 40) { T.length = 0; if (this.officer?.at !== null) this.lose(); } // the map moved us
    if (!T.length || Math.hypot(T[T.length - 1].x - p.x, T[T.length - 1].z - p.z) > 1) T.push({ x: p.x, z: p.z });
    if (!this.officer && T.length > 160) T.splice(0, T.length - 160);
    const o = this.officer;
    if (!o) return;
    if (o.at === null) {
      if ((o.wait -= dt) > 0) return;
      if (T.length < OFFICER.start) this.approach(p);
      if (T.length < 8) return;
      o.at = Math.max(0, T.length - 1 - OFFICER.start);
      this.ui.toast('Police', 'Somebody saw everything and, unusually, rang.', 'Lose them', 2600);
    }
    o.t += dt;
    const gap = T.length - 1 - o.at;
    if (o.t > OFFICER.patience || gap > OFFICER.lost) return this.lose(true);
    o.at = Math.min(T.length - 1, o.at + R.policeSpeed(this.heat) * dt);
    this.drive(o, dt);
    if (Math.hypot(this.car.position.x - p.x, this.car.position.z - p.z) < OFFICER.catch && o.t > 1.5) this.nick();
  }

  /** Nobody can hide by standing still: with no trail to follow, they come along the streets. */
  approach(p) {
    const far = this.props.docks.filter(d => { const r = Math.hypot(d.x - p.x, d.z - p.z); return r > OFFICER.start && r < 500; });
    const d = far[Math.floor(Math.random() * far.length)], way = d && this.game.path(d.x, d.z, p.x, p.z);
    if (!way) return;
    const pts = [...way.pts, [p.x, p.z]], T = this.trail;
    T.length = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az)));
      for (let k = 0; k < n; k++) T.push({ x: ax + (bx - ax) * k / n, z: az + (bz - az) * k / n });
    }
    T.push({ x: p.x, z: p.z });
  }

  drive(o, dt) {
    const T = this.trail, i = Math.min(Math.floor(o.at), T.length - 1), a = T[i], b = T[Math.min(i + 1, T.length - 1)], c = T[Math.min(i + 5, T.length - 1)], f = clamp(o.at - i, 0, 1), car = this.car;
    car.visible = true;
    car.position.set(a.x + (b.x - a.x) * f, this.streets.height(a.x, a.z), a.z + (b.z - a.z) * f);
    if (c !== a) o.yaw = Math.atan2(c.x - a.x, -(c.z - a.z));
    car.rotation.y = -(o.yaw ?? 0);
    o.roll = (o.roll || 0) + dt * R.policeSpeed(this.heat) / .32;
    car.tick(o.t, { siren: 1, speed: R.policeSpeed(this.heat), brake: 0, roll: o.roll });
    if ((o.wail = (o.wail || 0) - dt) <= 0) { o.wail = .55; o.high = !o.high; this.sound.ping(o.high ? 960 : 720, .5, .03, 'triangle'); }
  }

  lose(closed) {
    this.officer = null;
    this.heat = 0;
    if (this.car) this.car.visible = false;
    if (closed) { const c = R.caseClosed(++this.count); this.ui.toast(c.title, c.text, c.note, 5000); }
  }

  nick() {
    const n = this.bag.length;
    this.lose();
    this.empty();
    this.score.nicked++;
    this.score.spent = R.round(this.score.spent + R.NICKED);
    this.bike.v = 0;
    this.sound.thud(.6);
    this.ui.toast('Nicked', n ? 'The phones go into an evidence bag, where they will be safe from their owners.' : 'You had already sold them. They take your details and the details of your bike, which is not yours.', `${R.money(R.NICKED)} fine. The bike is still charging you.`, 6000);
    this.ui.save();
  }
}
