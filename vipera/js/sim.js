// Vipera 3D game rules. No rendering, no DOM: runs the same in the browser and in Node tests.
import * as C from './config.js';
import { think, thinkBoss } from './ai.js';
const { R, clamp, lerp } = C;

// --- Vector helpers: positions are unit vectors on the planet, directions are tangents --------
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const tangent = (v, p) => { const k = dot(v, p); return norm([v[0] - p[0] * k, v[1] - p[1] * k, v[2] - p[2] * k]); };
export const spin = (h, p, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(p, h); return [h[0] * c + x[0] * s, h[1] * c + x[1] * s, h[2] * c + x[2] * s]; };
export const along = (p, dir, dist) => { const a = dist / R, c = Math.cos(a), s = Math.sin(a); return [p[0] * c + dir[0] * s, p[1] * c + dir[1] * s, p[2] * c + dir[2] * s]; };
export const arc = (a, b) => R * Math.acos(clamp(dot(a, b), -1, 1));
export const angleTo = (h, d, p) => Math.atan2(dot(cross(h, d), p), dot(h, d));
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const randomDir = () => { const z = rnd(-1, 1), t = rnd(Math.PI * 2), r = Math.sqrt(1 - z * z); return [r * Math.cos(t), z, r * Math.sin(t)]; };
export const anyTangent = p => tangent(Math.abs(p[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], p);
export function lattice(n) {                              // evenly spread points on a sphere
  const g = Math.PI * (3 - Math.sqrt(5)), out = [];
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y); out.push([Math.cos(g * i) * r, y, Math.sin(g * i) * r]); }
  return out;
}
export function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// --- Terrain -------------------------------------------------------------------------------
// Solids: circle (rad) or box (hx, hy). Ramps rise along +x from 0 to h. All have a local frame u, v at c.
const terrains = new Map();
export function buildTerrain(arena = 1, turn = 0) {              // turn 0-2: each of a world's three levels has its own layout
  const id = arena + '.' + turn; if (terrains.has(id)) return terrains.get(id);
  const rand = seeded(6 + arena + turn * 100), list = [], sites = lattice(64).map(s => norm(s.map(x => x + (rand() - 0.5) * 0.09))), kinds = Array(64).fill(null);
  // Ramps first, each one as far as possible from all the others.
  for (let n = 0; n < C.RAMPS; n++) {
    let best = -1, i = 0; if (!n) i = Math.floor(rand() * 64);
    else sites.forEach((s, j) => { if (kinds[j]) return; let d = 9e9; sites.forEach((t, k) => { if (kinds[k]) d = Math.min(d, arc(s, t)); }); if (d > best) { best = d; i = j; } });
    kinds[i] = 'ramp';
  }
  const bag = Object.entries(C.LAYOUT[arena - 1]).flatMap(([k, n]) => Array(n).fill(k)); while (bag.length < 64 - C.RAMPS) bag.push('open');
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  sites.forEach((c, i) => {
    const u = spin(anyTangent(c), c, rand() * 6.283), v = cross(c, u), k = kinds[i] || bag.pop();
    const add = (o, x = 0, y = 0, turn = 0) => {
      const p = norm([0, 1, 2].map(k => c[k] + (u[k] * x + v[k] * y) / R)), uu = spin(tangent(u, p), p, turn);
      const size = o.type === 'circle' ? o.rad : Math.hypot(o.hx, o.hy);
      list.push({ ...o, smash: C.smashAt(o), seed: Math.floor(rand() * 1e6), c: p, u: uu, v: cross(p, uu), size, near: Math.cos((size + 6) / R) });
    };
    const post = (look, rad, h, x, y) => add({ type: 'circle', look, rad, h }, x, y), block = (look, hx, hy, h, x, y, turn) => add({ type: 'box', look, hx, hy, h }, x, y, turn);
    if (k === 'ramp') add({ type: 'ramp', hx: 7.5, hy: 3.8, h: 4.2 });
    if (k === 'big') block('big', 2.6 + rand() * 1.6, 2.4 + rand(), 2.2);
    if (k === 'tall') post('tall', 2.1 + rand() * 0.7, 4.4);
    if (k === 'pair') { post('tall', 1.5, 3.6, -3.6, 0); post('tall', 1.9, 4.6, 3.2, 1.5); }
    // A slot only small snakes fit through (about level 20 and under).
    if (k === 'slot') { block('slot', 4, 1, 2.6, 0, 2.05); block('slot', 4, 1, 2.6, 0, -2.05); }
    if (k === 'trio') for (let j = 0; j < 3; j++) post('slim', 0.95, 2.6, Math.cos(j * 2.094) * 3, Math.sin(j * 2.094) * 3);
    if (k === 'wall') block('wall', 5.5, 0.9, 2.4);
    if (k === 'corner') { block('wall', 4.4, 0.9, 2.4, 0, -3.5); block('wall', 3.1, 0.9, 2.4, -3.5, 0.5, Math.PI / 2); }
    if (k === 'ring') for (let j = 0; j < 7; j++) if (j !== 3 && j !== 6) post('stone', 1.1 + rand() * 0.5, 1.8 + rand() * 0.9, Math.cos(j * 0.898) * 7.4, Math.sin(j * 0.898) * 7.4);
  });
  terrains.set(id, list); return list;
}
export function local(o, p) {
  const d = dot(p, o.c); if (d < o.near) return null;
  return [dot(p, o.u) / d * R, dot(p, o.v) / d * R];
}
// Is this spot free of terrain, with some margin?
export function clear(terrain, p, margin) {
  for (const o of terrain) {
    const q = local(o, p); if (!q) continue;
    if (o.type === 'circle' ? Math.hypot(q[0], q[1]) < o.rad + margin : Math.abs(q[0]) < o.hx + margin && Math.abs(q[1]) < o.hy + margin) return false;
  }
  return true;
}
const rampHeight = (o, x) => o.h * clamp((x + o.hx) / (2 * o.hx), 0, 1);

// --- Snake ---------------------------------------------------------------------------------
const NEARBY = Math.cos(30 / R);
const CROWD = Math.cos(1.15 / R);                          // crumbs may sit close together, just not inside each other
const GAP = 0.5, CAP = 1400;                              // body path sampling
let nextId = 1;
export class Snake {
  constructor(o, p, h) {
    Object.assign(this, { id: nextId++, name: '?', skin: null, player: false, boss: false, speedMul: 1, brain: null, dir: null }, o);
    this.p = p; this.h = h; this.up = tangent(h, p);
    this.alt = 0; this.vz = 0; this.ramp = false; this.air = false;
    this.power = { speed: 0, armor: 0, magnet: 0 };
    this.stun = 0; this.biteCd = 0; this.hurt = 0; this.latch = false; this.gulp = 0; this.boost = 1; this.turnMul = 1;
    this.turn = 0; this.push = 1; this.tail = 0;             // turn rate now, how hard the stick is pushed (0-1), rattle regrowth left
    this.alive = true; this.loot = 0; this.agile ||= 1; this.reach ||= 1; this.powerTime ||= C.TUNE.power; this.kills = 0; this.peak = this.level; this.speed = 0;
    this.px = new Float64Array(CAP); this.py = new Float64Array(CAP); this.pz = new Float64Array(CAP); this.pa = new Float32Array(CAP);
    this.hi = 0; this.n = 0; this.acc = 0;
    this.resize();
    const back = h.map(x => -x), m = Math.ceil(this.len / GAP) + 3;
    for (let i = m; i >= 0; i--) this.deposit(along(p, back, i * GAP), 0);
  }
  resize() { this.r = C.radiusOf(this.level); this.len = Math.min(C.lengthOf(this.level), (CAP - 4) * GAP); this.rattle = Math.max(C.RATTLE_MIN, this.len * C.RATTLE); }
  grow(n) { this.level += n; this.peak = Math.max(this.peak, this.level); this.resize(); }
  deposit(p, alt) { const i = this.hi = (this.hi + 1) % CAP; this.px[i] = p[0]; this.py[i] = p[1]; this.pz[i] = p[2]; this.pa[i] = alt; if (this.n < CAP) this.n++; }
  // Body centre at distance s behind the head → out = [x, y, z, altitude]
  at(s, out = [0, 0, 0, 0]) {
    if (s <= 0) { out[0] = this.p[0]; out[1] = this.p[1]; out[2] = this.p[2]; out[3] = this.alt; return out; }
    let f, ax, ay, az, aa, b;
    if (s < this.acc) { f = s / this.acc; [ax, ay, az] = this.p; aa = this.alt; b = this.hi; }
    else {
      const k = (s - this.acc) / GAP, i = Math.min(Math.floor(k), this.n - 2); f = Math.min(k - i, 1);
      const a = (this.hi - i + CAP) % CAP; b = (a - 1 + CAP) % CAP;
      ax = this.px[a]; ay = this.py[a]; az = this.pz[a]; aa = this.pa[a];
    }
    const x = lerp(ax, this.px[b], f), y = lerp(ay, this.py[b], f), z = lerp(az, this.pz[b], f), l = Math.hypot(x, y, z) || 1;
    out[0] = x / l; out[1] = y / l; out[2] = z / l; out[3] = lerp(aa, this.pa[b], f); return out;
  }
  thick(s) { return this.r * C.taper(clamp(s / this.len, 0, 1)); }
  get headZone() { return this.r * 1.7; }
  get armored() { return this.power.armor > 0; }
  // Distance from the mouth to p, when the mouth runs from the head point to `ahead` in front of it.
  gap(p, ahead) { const f = dot(p, this.h) * R, k = clamp(f, 0, ahead); return Math.sqrt(Math.max(0, (2 - 2 * dot(p, this.p)) * R * R - 2 * f * k + k * k)); }
  // Can I bite this other snake at distance s along its body?
  canBite(o, s) {
    if (o.armored || (this.latch && s > o.headZone)) return false;   // latch: the boss has bitten and not let go yet; heads are always fair game
    if (this.level > o.level) return true;
    return o.level > 1 && o.tail <= 0 && s >= o.len - o.rattle;      // not bigger: only the rattle
  }
}

// --- Match ---------------------------------------------------------------------------------
export class Match {
  constructor({ stage = 1, tweaks = C.TUNE, upgrades = {}, skin = C.SKINS[0], aspect = 1.5, autoplay = false, terrain = null } = {}) {
    this.stage = stage; this.arena = C.worldOf(stage); this.k = (stage - 1) / (C.LEVELS - 1); this.upgrades = upgrades; this.diff = C.difficulty(stage, tweaks); this.aspect = aspect;
    this.land = this.terrain = terrain || buildTerrain(this.arena, (stage - 1) % C.EACH); this.events = [];
    this.huntTime = C.TUNE.hunt; this.bossTime = C.TUNE.boss; this.phase = 'hunt'; this.time = this.huntTime; this.clock = 0; this.freeze = 0;
    this.snakes = []; this.items = []; this.powers = []; this.views = new Map(); this.boss = null; this.result = null; this.regrow = 0;
    const n = Math.round(this.diff.rivals) + 1, tilt = randomDir(), roll = rnd(6.283), names = [...C.NAMES].sort(() => rnd() - 0.5);
    const e1 = anyTangent(tilt), e2 = cross(tilt, e1);
    const spots = lattice(n).map(q => {
      const x = q[0] * Math.cos(roll) - q[2] * Math.sin(roll), z = q[0] * Math.sin(roll) + q[2] * Math.cos(roll);
      return this.openSpot(norm([0, 1, 2].map(k => e1[k] * x + tilt[k] * q[1] + e2[k] * z)), 3);
    });
    const me = Math.floor(rnd(n));
    spots.forEach((p, i) => {
      // Face a direction whose starting screen has nobody else on it.
      let h; for (let k = 0; k < 60; k++) { h = spin(anyTangent(p), p, rnd(6.283)); if (!spots.some(o => o !== p && this.sees({ p, up: h, level: 1 }, o))) break; }
      if (i === me) this.player = new Snake({ name: 'You', player: true, skin, level: C.startLevel(upgrades), speedMul: C.speedBonus(upgrades), agile: C.turnBonus(upgrades), reach: C.reachBonus(upgrades), powerTime: C.powerTime(upgrades), brain: autoplay ? this.brain({ ...this.diff, skill: 0.8, aggression: 0.8, reaction: 0.18, miss: 0.05, comfort: 1e4 }) : null }, p, h);
      this.snakes.push(i === me ? this.player : new Snake({ name: names[i % names.length], skin: C.RIVAL_SKINS[i % C.RIVAL_SKINS.length], level: 1, speedMul: this.diff.speed * rnd(0.97, 1.03), brain: this.brain(this.diff) }, p, h));
    });
    for (const s of this.snakes) for (let i = 0; i < 6; i++) this.spawnFood(false, this.strew(s.p, rnd(4, 13)));   // a first bite in view
    for (let i = 0; i < C.TUNE.food * 3 && this.foodCount() < C.TUNE.food; i++) this.spawnFood(false);
    this.stock();
    this.rank();
  }
  brain(d) { return { ...d, aggression: d.aggression * rnd(0.7, 1.3), next: rnd(0.4), mode: 'food', target: null, chase: 0, rest: rnd(1, 4), ban: new Map(), seed: Math.floor(rnd(1e6)), drift: 0 }; }
  emit(type, data) { this.events.push({ type, ...data }); }
  view(L) { let v = this.views.get(L); if (!v) this.views.set(L, v = C.viewExtents(L, this.aspect)); return v; }
  setAspect(a) { if (Math.abs(a - this.aspect) > 0.01) { this.aspect = a; this.views.clear(); } }
  // Would a player of this snake's size have point p on screen?
  sees(s, p) {
    const a = arc(s.p, p); if (a < 1) return true;
    const v = this.view(s.level), d = tangent(p, s.p), y = dot(d, s.up) * a, x = dot(d, cross(s.up, s.p)) * a;
    return y < v.up && y > -v.down && Math.abs(x) < v.side;
  }
  openSpot(p, margin) { let q = p; for (let i = 0; i < 60 && !clear(this.terrain, q, margin); i++) q = along(p, spin(anyTangent(p), p, rnd(6.283)), rnd(1 + i * 0.25)); return norm(q); }

  // --- Items ---
  foodCount() { let n = 0; for (const i of this.items) if (i.type === 'food') n++; return n; }
  // Scattered like spilled crumbs: loose patches of every size, strays in between, and bare ground elsewhere.
  // Patches wander off to new places as food regrows, so there is never a pattern to learn.
  patch() { return { p: randomDir(), wide: rnd(2.2, 5) * rnd(0.7, 2.2), w: rnd(0.3, 1) ** 2 }; }
  strew(p, far) { return norm(along(p, spin(anyTangent(p), p, rnd(6.283)), far)); }
  spawnFood(hidden = true, near = null, loose = 3) {
    const spots = this.patches ||= Array.from({ length: 38 }, () => this.patch()); if (rnd() < 0.05) spots[Math.floor(rnd(spots.length))] = this.patch();
    for (let i = 0; i < 12; i++) {
      let p; if (near) p = i ? this.strew(near, rnd(loose)) : near;
      else if (rnd() < 0.3) p = randomDir();
      else { let k = rnd(spots.reduce((a, s) => a + s.w, 0)), j = 0; while (j < spots.length - 1 && (k -= spots[j].w) > 0) j++; p = this.strew(spots[j].p, spots[j].wide * Math.sqrt(-2 * Math.log(1 - rnd(0.98)))); }
      if (!clear(this.terrain, p, 1) || (hidden && this.sees(this.player, p))) continue;
      if (this.items.some(it => dot(it.p, p) > CROWD)) continue;
      return this.items.push({ type: 'food', p: norm(p), alt: 0, born: this.clock, hue: Math.floor(rnd(5)), seed: Math.floor(rnd(1000)) });
    }
  }
  // Whatever is bitten off bursts into food in that snake's own colours.
  scatter(o, from, count, wide = o.r * 1.2 + 2) {   // wide: how far they burst from the body
    const q = [0, 0, 0, 0];
    for (let i = 0; i < count; i++) {
      o.at(lerp(from, o.len, rnd()), q);                    // they burst out sideways, never in a row
      const p = norm([q[0], q[1], q[2]]); let c = p;
      for (let k = 0; k < 6; k++) { const t = this.strew(p, wide * Math.sqrt(rnd())); if (clear(this.terrain, t, 0.8)) { c = t; break; } }
      this.items.push({ type: 'drop', skin: o.skin, p: c, from: p, alt: q[3], born: this.clock - rnd(0.12), seed: Math.floor(rnd(1000)) });
    }
  }
  // Power-ups keep their distance: a new one goes about as far from all the others as the planet allows, and further still
  // from its own kind. Any of the roomiest spots will do, so nobody can camp where the last one was.
  placePower(w) {
    const spots = [], others = this.powers.filter(o => o !== w && o.on);
    for (let i = 0; i < 90; i++) {
      const p = this.openSpot(randomDir(), 2.5); if (this.clock > 0 && this.sees(this.player, p)) continue;
      let room = 200; for (const o of others) room = Math.min(room, arc(o.p, p) * (o.type === w.type ? 0.8 : 1)); spots.push([room, p]);
    }
    spots.sort((a, b) => b[0] - a[0]); const good = spots.filter(s => s[0] > spots[0][0] * 0.9);
    Object.assign(w, { p: good.length ? good[Math.floor(rnd(good.length))][1] : this.openSpot(randomDir(), 2.5), on: true, born: this.clock });
  }
  // Exactly as many slots of each kind as the settings ask for. `extra` ones were dropped by hand and never come back.
  stock() {
    for (const type of C.POWERS) {
      const own = this.powers.filter(w => !w.extra && w.type === type);
      while (own.length < C.TUNE.each) { const w = { slot: this.powers.length, on: false, t: 0, type, p: null }; own.push(w); this.powers.push(w); }
      own.forEach((w, i) => { const spare = i >= C.TUNE.each; if (w.spare && !spare) w.t = 0; w.spare = spare; if (spare) w.on = false; });
    }
    for (const w of this.powers) if (!w.on && !w.spare && !w.extra && w.t <= 0) this.placePower(w);
  }
  dropPower(type, side = 0) {                             // from the Tweaks panel: just ahead of the player
    const s = this.player, h = spin(s.h, s.p, side), p = this.openSpot(along(s.p, h, 9 + s.r * 3), 1.5); let w = this.powers.find(w => w.extra && !w.on);
    if (!w) this.powers.push(w = { slot: this.powers.length, extra: true }); Object.assign(w, { type, p, on: true, born: this.clock - 1 });
  }
  // Settings changed mid-round: bring every snake in line.
  retune() {
    const old = this.diff, d = this.diff = C.difficulty(this.stage, C.TUNE); this.views.clear(); this.stock();
    for (const s of this.snakes) {
      if (s.boss) s.speedMul = this.bossSpeed(); else if (!s.player) { s.speedMul *= d.speed / old.speed; if (s.brain) s.brain.aggression = old.aggression ? s.brain.aggression * d.aggression / old.aggression : d.aggression; s.powerTime = C.TUNE.power; }
      s.resize();
    }
    this.setUpgrades(this.upgrades);
  }
  skipToBoss() { if (this.phase !== 'hunt' || !this.player.alive || this.result) return; this.leader = this.player; this.startBoss(); }
  setUpgrades(up) {
    const s = this.player, more = C.startLevel(up) - C.startLevel(this.upgrades); this.upgrades = up;
    Object.assign(s, { speedMul: C.speedBonus(up), agile: C.turnBonus(up), reach: C.reachBonus(up), powerTime: C.powerTime(up) }); if (more) { s.level = Math.max(1, s.level + more); s.peak = Math.max(s.peak, s.level); s.resize(); }
  }
  bossSpeed() { return lerp(0.88, 0.94, this.k) * C.TUNE.bossSpeed; }

  // --- Main step ---
  step(dt) {
    if (!(dt > 0)) return;
    if (this.result) { this.clock += dt; this.fall(dt); return; }
    if (this.freeze > 0) { this.freeze = Math.max(0, this.freeze - dt); this.clock += dt; return; }
    this.clock += dt; this.time -= dt;
    for (const s of this.snakes) if (s.alive) this.move(s, dt);
    const order = this.snakes.filter(s => s.alive).sort((a, b) => b.level - a.level);
    for (const s of order) if (s.alive) this.contacts(s);
    this.pickups(dt);
    this.snakes = this.snakes.filter(s => s.alive || s.player);
    this.regrow = Math.min(this.regrow + C.TUNE.regrow * dt, 40);
    if (this.regrow >= 1 && this.foodCount() < C.TUNE.food) { this.spawnFood(); this.regrow--; }
    // Never leave the player on bare ground: when the area thins out, a few crumbs grow just out of sight.
    if ((this.sow = (this.sow || 0) - dt) <= 0 && this.phase === 'hunt') { this.sow = 0.14; let near = 0; for (const it of this.items) if (it.type === 'food' && dot(it.p, this.player.p) > NEARBY) near++; if (near < Math.min(16, C.TUNE.food / 30)) this.spawnFood(true, this.strew(this.player.p, rnd(13, 34)), 7); }
    for (const w of this.powers) if (!w.on && !w.extra && !w.spare && (w.t -= dt) <= 0) this.placePower(w);
    this.rank(); this.phases();
  }
  fall(dt) { for (const s of this.snakes) if (s.alive && s.alt > 0) this.height(s, dt); }
  rank() {
    this.ranking = this.snakes.filter(s => s.alive).sort((a, b) => b.level - a.level || (b.player ? 1 : 0) - (a.player ? 1 : 0));
    this.leader = this.ranking[0] || null;
  }
  phases() {
    const me = this.player;
    if (!me.alive) return this.finish(false, this.phase === 'boss' ? 'boss' : 'eaten');
    if (this.phase === 'hunt' && (this.time <= 0 || this.ranking.length === 1)) {
      if (this.leader !== me) return this.finish(false, 'outgrown');
      return this.startBoss();
    }
    if (this.phase === 'boss') {
      if (!this.boss.alive) return this.finish(true, 'killed');
      if (this.time <= 0) return this.finish(me.level > this.boss.level, me.level > this.boss.level ? 'outgrew' : 'time');
    }
  }
  finish(won, why) {
    const killed = why === 'killed', rank = this.ranking.indexOf(this.player) + 1 || this.ranking.length + 1;
    const bounty = won ? C.bossBounty(this.stage, this.time, killed, this.bossTime) : 0;
    this.result = { won, why, rank, level: this.player.peak, loot: this.player.loot, kills: this.player.kills, killer: this.player.killer || null,
      bounty, coins: Math.round((this.player.loot + bounty) * C.coinBonus(this.upgrades)), time: this.phase === 'boss' ? this.bossTime - Math.max(0, this.time) : 0, leader: this.leader };
    this.emit(won ? 'victory' : 'defeat', {});
  }
  bossLevel() { return Math.max(2, Math.round(C.bossSize(this.stage) * C.TUNE.bossSize)); }      // fixed for each level, however big you are
  startBoss() {
    const me = this.player, level = this.bossLevel();
    for (const s of this.snakes) if (s !== me) { s.alive = false; this.emit('poof', { s }); }
    const p = this.openSpot(along(me.p, spin(me.h, me.p, rnd(-0.6, 0.6)), 46), 4), h = tangent(me.p, p);
    this.boss = new Snake({ name: 'Arena Boss', boss: true, level, skin: C.BOSS_SKIN, speedMul: this.bossSpeed(), brain: { ...this.brain(this.diff), state: 'stalk', t: 2.5 } }, p, h);
    this.boss.full = level; this.snakes = [me, this.boss];
    this.phase = 'boss'; this.time = this.bossTime; this.freeze = 3; this.rank();
    this.emit('boss', { level });
  }

  // --- Movement ---
  shift(s, dir, dist) {                                   // slide along the sphere, carrying heading and camera frame
    const a = dist / R, c = Math.cos(a), sn = Math.sin(a), p = s.p;
    const p2 = [p[0] * c + dir[0] * sn, p[1] * c + dir[1] * sn, p[2] * c + dir[2] * sn], d2 = [dir[0] * c - p[0] * sn, dir[1] * c - p[1] * sn, dir[2] * c - p[2] * sn];
    for (const key of ['h', 'up']) { const w = s[key], k = dot(w, dir); s[key] = [w[0] + k * (d2[0] - dir[0]), w[1] + k * (d2[1] - dir[1]), w[2] + k * (d2[2] - dir[2])]; }
    s.p = norm(p2); s.h = tangent(s.h, s.p); s.up = tangent(s.up, s.p);
  }
  move(s, dt) {
    for (const k in s.power) if (s.power[k] > 0) { s.power[k] = Math.max(0, s.power[k] - dt); if (!s.power[k] && s.player) this.emit('powerEnd', { kind: k }); }
    s.stun = Math.max(0, s.stun - dt); s.biteCd = Math.max(0, s.biteCd - dt); s.hurt = Math.max(0, s.hurt - dt); s.tail = Math.max(0, s.tail - dt); s.gulp = Math.max(0, s.gulp - dt * 4);
    if (s.brain) (s.boss ? thinkBoss : think)(this, s, dt);
    // Turning has weight: the rate builds up, never exceeds what the stick asks for, and eases off near the target.
    const top = Math.min(C.turnOf(s.level) * s.agile, C.speedOf(s.level) / (C.TIGHTEST * s.r)), max = top * s.turnMul * s.push;
    const aim = s.dir && s.stun <= 0 ? clamp(angleTo(s.h, tangent(s.dir, s.p), s.p) * C.TUNE.ease, -max, max) : 0;
    const build = aim * s.turn >= 0 && Math.abs(aim) > Math.abs(s.turn) ? 1 : 3, slew = top / C.TUNE.build * build * dt;
    s.turn += clamp(aim - s.turn, -slew, slew);
    if (s.turn) s.h = spin(s.h, s.p, s.turn * dt);
    s.speed = C.speedOf(s.level) * s.speedMul * s.boost * (s.power.speed > 0 ? C.TUNE.boost : 1) * (s.ramp ? 0.72 : 1) * (s.stun > 0 ? 1.15 : 1);
    const before = s.p, altBefore = s.alt;
    this.shift(s, s.h, s.speed * dt);
    this.solids(s); this.height(s, dt);
    const d = arc(before, s.p); s.acc += d;
    while (s.acc >= GAP) { s.acc -= GAP; const f = d > 0 ? clamp(1 - s.acc / d, 0, 1) : 1; s.deposit(norm([0, 1, 2].map(k => lerp(before[k], s.p[k], f))), lerp(altBefore, s.alt, f)); }
  }
  height(s, dt) {
    let ground = 0;
    for (const o of this.terrain) if (o.type === 'ramp') {
      const q = local(o, s.p); if (!q || Math.abs(q[0]) > o.hx || Math.abs(q[1]) > o.hy) continue;
      const h = rampHeight(o, q[0]); if (s.alt >= h - C.climbOf(s.r)) ground = h;
    }
    const drop = s.alt - ground;
    if (drop > 0.4 || (s.air && drop > 0)) {
      if (!s.air) { s.air = true; s.vz = 0; if (s.player) this.emit('leap', { s }); }
      s.vz -= 26 * dt; s.alt += s.vz * dt;
      if (s.alt <= ground) { s.alt = ground; s.air = false; this.emit('land', { s }); }
    } else { s.alt = Math.min(ground, s.alt + 15 * dt); s.vz = 0; s.air = false; }
    s.ramp = ground > 0.05 && !s.air;
  }
  solids(s) {
    const rr = s.r * 0.85, climb = C.climbOf(s.r);
    for (const o of this.terrain) {
      const q = local(o, s.p); if (!q) continue;
      const [x, y] = q; let nx = 0, ny = 0, push = 0;
      if (o.type === 'circle') {
        if (s.alt >= o.h) continue;
        const d = Math.hypot(x, y) || 0.01; push = o.rad + rr - d; nx = x / d; ny = y / d;
      } else {
        const ramp = o.type === 'ramp';
        if (ramp ? s.alt >= rampHeight(o, x) - climb : s.alt >= o.h) continue;
        const cx = clamp(x, -o.hx, o.hx), cy = clamp(y, -o.hy, o.hy), d = Math.hypot(x - cx, y - cy);
        if (d > 0) { push = rr - d; nx = (x - cx) / d; ny = (y - cy) / d; }
        else {                                            // centre got inside: leave by the nearest side
          const ex = o.hx - Math.abs(x), ey = o.hy - Math.abs(y);
          if (ex < ey && !(ramp && x < 0)) { push = ex + rr; nx = Math.sign(x) || 1; } else { push = ey + rr; ny = Math.sign(y) || 1; }
        }
      }
      if (push > 0 && s.level >= o.smash) this.smash(o, s);
      else if (push > 0) this.rebound(s, tangent([0, 1, 2].map(k => o.u[k] * nx + o.v[k] * ny), s.p), push, 'wall');
    }
  }
  smash(o, s) { this.terrain = this.terrain.filter(x => x !== o); this.emit('smash', { s, o }); }      // gone for the rest of the round
  // Glancing contact slides along; anything squarer bounces you away.
  rebound(s, n, push, what) {
    this.shift(s, n, push + 0.01); n = tangent(n, s.p);
    const k = dot(s.h, n); if (k >= 0) return;
    if (k > -0.3) { s.h = tangent([0, 1, 2].map(i => s.h[i] - n[i] * k), s.p); return; }
    let h = [0, 1, 2].map(i => s.h[i] - 2 * n[i] * k); const out = dot(h, n);
    if (out < 0.55) h = h.map((v, i) => v + n[i] * (0.55 - out));
    h = tangent(h, s.p); const swing = angleTo(s.h, h, s.p); if (Math.abs(swing) > C.BOUNCE_TURN) h = spin(s.h, s.p, Math.sign(swing) * C.BOUNCE_TURN);
    s.h = tangent(h, s.p); s.turn = 0;
    if (s.stun <= 0) this.emit('bounce', { s, what });
    s.stun = 0.2; if (s.brain) { s.brain.next = 0.22; if (s.brain.mode === 'hunt') s.brain.chase += 1; }
  }

  // --- Snake against snake ---
  contacts(a) {
    const q = [0, 0, 0, 0];
    for (const b of this.snakes) {
      if (b === a || !b.alive || !a.alive) continue;
      if (arc(a.p, b.p) > b.len + a.r * 1.65 + b.r + 1) { a.latch = false; continue; }
      let best = 0, bs = -1, bn = null, blocked = 0, bbn = null, near = 9;
      for (let s = 0; s <= b.len; s += s < 3 ? 0.25 : 0.5) {
        b.at(s, q);
        const w = b.thick(s), reach = (a.r + w) * 0.88, d2 = 2 - 2 * dot(q, a.p), bites = a.canBite(b, s), lim = (bites ? reach + a.r * C.MOUTH.bite : reach) / R;
        if (a.latch) near = Math.min(near, R * Math.sqrt(Math.max(0, d2)) - reach);
        if (d2 > lim * lim || Math.abs(q[3] - a.alt) > (a.r + w) * 0.8) continue;
        const depth = reach - (bites ? a.gap(q, a.r * C.MOUTH.bite) : R * Math.sqrt(Math.max(0, d2))), to = d2 > 1e-7 ? tangent(q, a.p) : a.h;
        if (bites) { if (depth > best && dot(to, a.h) > -0.25) { best = depth; bs = s; bn = to; } }
        else if (depth > blocked) { blocked = depth; bbn = to; }
      }
      if (a.latch && (near > a.r * C.MOUTH.bite + 0.3 || a.brain.state !== 'tired')) a.latch = false;
      if (bs >= 0 && best >= blocked * (a.level > b.level ? 1 : 0.4)) { if (a.biteCd <= 0) this.bite(a, b, bs); }
      else if (bbn) {
        if (b.canBite(a, 0) && b.level > a.level && arc(a.p, b.p) < (a.r + b.r) && dot(tangent(a.p, b.p), b.h) > -0.25 && b.biteCd <= 0) { this.kill(b, a); continue; }
        if (b.armored && a.level > b.level && a.stun <= 0) this.emit('block', { s: b, a });   // it would have been a bite
        this.rebound(a, bbn.map(x => -x), blocked, 'snake');
      }
    }
  }
  bite(a, b, s) {
    a.biteCd = 0.09; a.gulp = 1;
    if (a.boss && a.level > b.level && s > b.headZone) return this.ram(a, b);
    if (a.level <= b.level) return this.nibble(a, b);
    const cut = Math.max(0, s - a.r * 0.4), body = b.len - b.headZone;
    let keep = Math.min(b.level - 1, Math.floor(b.level * (cut - b.headZone) / body));
    if (s <= b.headZone || keep < 1) return this.kill(a, b);
    const lost = b.level - keep, big = lost >= 3;
    this.scatter(b, cut, lost);
    b.level = keep; b.resize(); b.hurt = 0.35;
    if (b.boss && big) { b.brain.state = 'stalk'; b.brain.t = 1; }
    this.emit('bite', { a, b, lost });
  }
  // A smaller snake snaps off the rattle and nothing more.
  nibble(a, b) {
    const lost = Math.min(b.level - 1, Math.max(1, Math.round(b.level * C.RATTLE)));
    this.scatter(b, b.len - b.rattle, lost, a.r * 0.45 + 0.3);   // close enough to scoop up as you pass
    b.level -= lost; b.resize(); b.hurt = 0.25; b.tail = C.RATTLE_GROW;
    this.emit('bite', { a, b, lost, nibble: true });
  }
  // The boss only finishes you by taking your head. Anywhere else it knocks some tail loose and is dazed. One bite
  // is one bite: its mouth has to come clear of your body, or its daze has to end, before it can bite there again. You get no protection. A charge hits twice as hard as a casual snap.
  ram(a, b) {
    const charging = a.brain.state === 'charge', lost = Math.min(b.level - 1, Math.max(1, Math.floor(b.level * C.TUNE.bossHit * (charging ? 1 : 0.5))));
    this.scatter(b, b.len * (1 - lost / b.level), lost, b.r + 0.6);
    b.level -= lost; b.resize(); b.hurt = 0.35; a.latch = true;
    a.brain.state = 'tired'; a.brain.t = lerp(2.4, 1.4, this.k); a.stun = 0;
    this.emit('bite', { a, b, lost, ram: true });
  }
  kill(a, b) {
    this.scatter(b, 0, b.level); b.alive = false; b.killer = a; a.kills++; a.gulp = 1; a.biteCd = 0.09;
    this.emit('kill', { a, b, lost: b.level });
  }

  // --- Eating ---
  pickups(dt) {
    const live = this.snakes.filter(s => s.alive), items = this.items;
    for (const s of live) { s.eat = s.boss ? 0 : s.r * C.MOUTH.wide * s.reach + C.MOUTH.crumb; s.eat2 = s.boss ? 0 : ((s.eat + s.r * C.MOUTH.scoop) / R) ** 2;   // the boss has had its fill: everything on the ground is yours
      s.pull2 = s.power.magnet > 0 ? ((C.TUNE.magnet + s.r) / R) ** 2 : 0; }
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]; let gone = false;
      if (it.alt > 0) it.alt = Math.max(0, it.alt - 12 * dt);
      if (it.type === 'drop' && this.clock - it.born > C.TUNE.dropLife) gone = true;
      else if (this.clock - it.born > 0.12) for (const s of live) {
        const p = it.p, d2 = 2 - 2 * (p[0] * s.p[0] + p[1] * s.p[1] + p[2] * s.p[2]);
        if (d2 < s.eat2 && s.gap(p, s.r * C.MOUTH.scoop) < s.eat && Math.abs(s.alt - it.alt) < s.r + 1) {
          s.grow(1); if (it.type === 'drop') s.loot++; s.gulp = Math.max(s.gulp, 0.5); gone = true;
          if (s.player) this.emit(it.type, { s }); break;
        }
        if (d2 < s.pull2) it.p = norm(along(p, tangent(s.p, p), Math.min(26 * dt, R * Math.sqrt(d2))));
      }
      if (gone) { items[i] = items[items.length - 1]; items.pop(); }
    }
    for (const w of this.powers) if (w.on) for (const s of live) if (!s.boss && s.gap(w.p, s.r * C.MOUTH.scoop) < s.r * C.MOUTH.wide + 1.6 && s.alt < 2) {
      s.power[w.type] = s.powerTime; w.on = false; w.t = C.TUNE.wait * rnd(0.75, 1.25); this.emit('power', { s, kind: w.type }); break;
    }
  }
}
