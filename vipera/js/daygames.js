// Coil and Burrow on screen: controls, movement and pictures. The rules are in puzzles.js.
// Each game gets env: { skin, sfx, calm, ms() the clock, begin() start it, won() finished, tip(text), changed() }.
import { coil, burrow, beside, heading, DIR } from './puzzles.js';
import { TAU, Bits, box, clamp, cut, dot, ease, egg, lerp, measure, shell, snake, spring } from './paint2d.js';
import { seeded } from './sim.js';
const CONF = ['#ff5b4d', '#ffd23f', '#2fc765', '#46b8ff', '#ffffff', '#a86bff'];

class Board {
  constructor(p, env) { this.p = p; this.env = env; this.bits = new Bits(); this.t = 0; this.gulp = 0; this.legs = []; this.hints = 0; this.end = 0; this.over = false; this.restarts = 0; this.log = []; }
  layout(W, H, r) { const p = this.p, S = this.S = Math.floor(Math.min(r.w / p.w, r.h / p.h, 92)); this.W = W; this.H = H; this.x = Math.round(r.x + (r.w - S * p.w) / 2); this.y = Math.round(r.y + (r.h - S * p.h) / 2); this.back = null; }
  xy(c) { return [this.x + (c % this.p.w + 0.5) * this.S, this.y + (Math.floor(c / this.p.w) + 0.5) * this.S]; }
  cell(x, y) { const a = Math.floor((x - this.x) / this.S), b = Math.floor((y - this.y) / this.S); return a < 0 || b < 0 || a >= this.p.w || b >= this.p.h ? -1 : b * this.p.w + a; }
  // The still part of the picture is painted once per size.
  scene(g, k) { if (!this.back) { const c = this.back = document.createElement('canvas'); c.width = this.W * k; c.height = this.H * k; const b = c.getContext('2d'); b.scale(k, k); this.ground(b); } g.drawImage(this.back, 0, 0, this.W, this.H); }
  ate(c, gold) { this.legs.push(this.env.ms()); this.gulp = 1; const [x, y] = this.xy(c); this.bits.add(x, y, gold ? CONF : ['#fffaf0', '#ffe2a0', '#ff8a5c'], 12, this.S * 3.4, { size: this.S * 0.09 }); this.env.sfx.drop(); }
  // Starting again is always allowed, but it's counted. The clock runs on.
  again() { if (this.over || !this.touched) return false; this.restarts++; this.reset(); this.env.changed(); return true; }
  lost() { this.env.sfx.nope(); this.env.tip("It can't be finished from here. Restart to try again."); }          // what a hint says when it's already too late
  finish() { this.over = true; this.end = 0.001; this.env.sfx.victory(); this.env.changed(); }
  party(dt, after = 1.5) { if (!this.end) return; const was = this.end; this.end += dt; if (!this.env.calm && Math.floor(was * 9) !== Math.floor(this.end * 9) && this.end < 1.1) this.bits.add(this.x + Math.random() * this.S * this.p.w, this.y + Math.random() * this.S * this.p.h * 0.6, CONF, 8, 230, { square: true, life: 1.5, size: 5 }); if (was < after && this.end >= after) this.env.won(); }
  look() { const e = this.env; return { t: e.calm ? 0.5 : this.t, gulp: this.gulp, still: e.calm }; }
}

// --- Coil ------------------------------------------------------------------------------------------------------------
export class Coil extends Board {
  constructor(p, env) { super(p, env); this.reset(true); }
  reset(first) { this.path = []; this.drawn = []; this.len = 0; this.hatch = 0; this.last = null; this.on = -1; this.brush = []; this.legs = []; if (!first) this.log.push('restart'); this.tips(); }
  get head() { return this.path[this.path.length - 1]; }
  get touched() { return this.path.length > 1; }
  get stuck() { return !this.over && this.path.length > 0 && ![0, 1, 2, 3].some(d => { const c = beside(this.p, this.head, d); return c >= 0 && coil.put(this.p, this.path, c) !== this.path; }); }
  tips() { const p = this.p, n = coil.got(p, this.path), left = coil.size(p) - this.path.length; this.env.tip(!this.path.length ? 'Tap the egg to hatch your snake.' : this.over ? '' : this.stuck ? 'Stuck! Restart to try again.' : this.path.length < 3 ? 'Now drag it over every square, eggs in order. There is no going back.' : n === p.eggs.length - 1 ? left > 1 ? `The last egg opens when every square is covered. ${left - 1} to go.` : 'Now the golden egg!' : ''); }
  set(path) {
    if (this.over || path === this.path) return; const p = this.p, n0 = coil.got(p, this.path), n1 = coil.got(p, path); this.path = path;
    this.env.sfx.step(path.length / coil.size(p)); if (n1 > n0) this.ate(path[path.length - 1], n1 === p.eggs.length); if (this.stuck && !coil.won(p, path)) this.env.sfx.nope();
    if (coil.won(p, path)) this.finish(); this.tips(); this.env.changed();
  }
  crack() { if (this.path.length) return; this.hatch = 0.001; this.path = this.drawn = [this.p.eggs[0]]; this.env.begin(); this.env.sfx.crack(); this.log.push('hatch'); this.tips(); this.env.changed(); }
  down(x, y) { this.last = [x, y]; if (!this.path.length) { const [a, b] = this.xy(this.p.eggs[0]); if (Math.hypot(x - a, y - b) < this.S * 0.9) this.crack(); this.from = this.on = this.cell(x, y); this.brush = [this.on]; return; } this.on = this.from = this.cell(x, y); this.brush = [this.on]; }
  move(x, y) { if (!this.last) return; const [a, b] = this.last, n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / (this.S / 6))); for (let i = 1; i <= n; i++) this.reach(lerp(a, x, i / n), lerp(b, y, i / n)); this.last = [x, y]; }
  up() { this.last = null; if (this.path.length && this.on >= 0 && this.on === this.from && this.brush.length === 1) this.set(coil.put(this.p, this.path, this.on)); this.log.push(this.path.length); this.brush = []; }     // a tap on the next square works too
  // Go to the square under the finger, by way of the ones it brushed. Squares can't be given back, so one only counts once the
  // finger is properly in it.
  reach(x, y) {
    const p = this.p, w = p.w, c = this.cell(x, y); if (c < 0 || c === this.on || !this.path.length || this.over) return; if (!this.brush.includes(c)) this.brush.push(c);
    if (this.on >= 0) { const [a, b] = this.xy(this.on), dx = Math.abs(x - a), dy = Math.abs(y - b), far = this.S * 0.62; if (c % w !== this.on % w && dx < far || Math.floor(c / w) !== Math.floor(this.on / w) && dy < far) return; } this.on = c;
    const h = this.head; if (c === h) { this.brush = [c]; return; } let next = coil.put(p, this.path, c);
    if (next === this.path) {                                // two squares on: which one is between them?
      const mids = [0, 1, 2, 3].map(d => beside(p, h, d)).filter(m => m >= 0 && heading(p, m, c) >= 0), seen = mids.filter(m => this.brush.includes(m)), over = this.brush.some(k => k !== h && this.path.includes(k));
      for (const m of seen.length ? seen : over ? [] : mids) { const a = coil.put(p, this.path, m), b = a === this.path ? a : coil.put(p, a, c); if (b.length === this.path.length + 2) { this.set(a); next = b; break; } }
    }
    if (next === this.path) { if (this.path.includes(c) && heading(p, h, c) >= 0 && !this.stuck) this.env.tip('That square is taken, and there is no going back.'); return; }
    this.brush = [c]; this.set(next);
  }
  key(d) { if (!this.path.length) return this.crack(); if (this.over) return; const c = beside(this.p, this.head, d), n = c < 0 ? this.path : coil.put(this.p, this.path, c); if (n === this.path) this.env.sfx.nope(); else this.set(n); }
  hint() { if (this.over) return; if (!this.path.length) return this.crack(); this.hints++; this.log.push('hint'); if (coil.right(this.p, this.path) < this.path.length) return this.lost(); for (let i = 0; i < 3 && !this.over; i++) this.set(coil.put(this.p, this.path, this.p.sol[this.path.length])); }
  info() { return [['Covered', this.path.length + '/' + coil.size(this.p)], ['Restarts', this.restarts]]; }
  result() { return { moves: coil.size(this.p), restarts: this.restarts, legs: this.legs }; }
  ground(g) {
    const { W, H, S, p } = this, w = S * p.w, h = S * p.h, r = seeded(5); g.fillStyle = '#ffc04d'; g.fillRect(0, 0, W, H);
    g.lineCap = 'round'; for (let i = 0; i < 90; i++) { const a = r() * TAU, d = Math.max(w, h) * (0.62 + r() * 0.5), q = 0.12 + r() * 0.22; g.strokeStyle = ['#ffce70', '#f6ac34', '#ffd88a'][i % 3]; g.lineWidth = 5 + r() * 6; g.beginPath(); g.arc(this.x + w / 2, this.y + h / 2, d, a, a + q); g.stroke(); }
    box(g, this.x - 13, this.y - 7, w + 26, h + 26, 30, '#c97a17'); box(g, this.x - 13, this.y - 13, w + 26, h + 26, 30, '#fff0cc');
    for (let c = 0; c < p.w * p.h; c++) { const [x, y] = this.xy(c); if (p.rocks.includes(c)) { const q = S * 0.4; box(g, x - q, y - q * 0.72, q * 2, q * 1.72, q * 0.6, '#8b6a4a'); box(g, x - q, y - q, q * 2, q * 1.7, q * 0.62, '#b99772'); g.fillStyle = '#d3b590'; g.beginPath(); g.ellipse(x - q * 0.28, y - q * 0.52, q * 0.42, q * 0.2, -0.3, 0, TAU); g.fill(); dot(g, x + q * 0.4, y + q * 0.1, q * 0.13, '#8b6a4a'); dot(g, x + q * 0.1, y + q * 0.32, q * 0.09, '#8b6a4a'); } else { box(g, x - S * 0.46, y - S * 0.46, S * 0.92, S * 0.92, S * 0.2, '#f1d59c'); box(g, x - S * 0.46, y - S * 0.42, S * 0.92, S * 0.88, S * 0.2, '#ffe2a8'); } }
  }
  draw(g, dt, k) {
    this.t += dt; this.gulp = Math.max(0, this.gulp - dt * 4); this.scene(g, k); const { p, S } = this, skin = this.env.skin, first = p.eggs[0], [ex, ey] = this.xy(first);
    // The body chases the path.
    const want = this.path.length - 1; if (this.len < want) this.len = Math.min(want, this.len + dt * Math.max(16, (want - this.len) * 14)); this.drawn = this.path;
    for (const c of this.path) { const [x, y] = this.xy(c); g.globalAlpha = 0.3; box(g, x - S * 0.46, y - S * 0.42, S * 0.92, S * 0.88, S * 0.2, skin.colors[0]); g.globalAlpha = 1; }
    p.eggs.forEach((c, i) => { if (!i || this.path.includes(c)) return; const next = i === coil.got(p, this.path), [x, y] = this.xy(c), last = i === p.eggs.length - 1, sleep = last && this.path.length < coil.size(p) - 1; egg(g, x, y + (next && !this.env.calm ? Math.sin(this.t * 5) * S * 0.03 : 0), S * (next ? 0.33 : 0.3), { n: i + 1, gold: last, dim: last && next && sleep }); });
    if (!this.path.length) {                                 // waiting in the shell
      const q = this.env.calm ? 0 : this.t % 1.8, wob = q < 0.5 ? Math.sin(q * 25) * 0.13 * (1 - q * 2) : 0, pulse = (this.t % 1.4) / 1.4; g.globalAlpha = (1 - pulse) * 0.9; g.strokeStyle = '#ff5b4d'; g.lineWidth = 5; g.beginPath(); g.arc(ex, ey, S * (0.42 + pulse * 0.42), 0, TAU); g.stroke(); g.globalAlpha = 1; egg(g, ex, ey, S * 0.4, { n: 1, tilt: wob });
    } else {
      const h = this.hatch = Math.min(1, this.hatch + dt / 0.55), out = ease((h - 0.45) / 0.55);
      if (h < 0.45) egg(g, ex, ey, S * 0.4, { n: 1, crack: h / 0.45, tilt: Math.sin(h * 60) * 0.1 });
      else {
        if (h < 1 || this.len < 0.02) { const nose = first % p.w > p.w / 2 ? -1 : 1, pts = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 4.1, r = S * 0.2; pts.push([ex + nose * (S * 0.1 - Math.sin(a) * r * 0.9), ey + Math.cos(a) * r * 0.75 - S * 0.03]); } g.save(); g.translate(ex, ey + S * 0.1 * (1 - out)); g.scale(spring(out) || 0.01, spring(out) || 0.01); g.translate(-ex, -ey); if (this.len < 0.02) snake(g, cut(pts, S * 0.75), S * 0.34, skin, { ...this.look(), round: 2 }); g.restore(); }
        if (h < 1) { if (h - dt / 0.55 < 0.45) this.bits.add(ex, ey, ['#fffaf0', '#f0dfcb'], 12, S * 3, { size: S * 0.07 }); g.globalAlpha = 1 - ease((h - 0.7) / 0.3); const f = (h - 0.45) / 0.55; shell(g, ex - S * 0.5 * f, ey - S * 0.85 * f + S * 0.9 * f * f, S * 0.4, true, -1.5 * f); shell(g, ex + S * 0.14 * f, ey + S * 0.12 * f, S * 0.4, false, 0.25 * f); g.globalAlpha = 1; }
        if (this.len >= 0.02) { const m = Math.floor(this.len), f = this.len - m, pts = this.drawn.slice(0, m + 1).map(c => this.xy(c)); if (f > 1e-3 && this.drawn[m + 1] !== undefined) { const a = this.xy(this.drawn[m]), b = this.xy(this.drawn[m + 1]); pts.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f)]); } snake(g, pts.reverse(), S * 0.56, skin, { ...this.look(), round: S * 0.42, wave: this.end && !this.env.calm ? (this.end * 1.1) % 1.4 : undefined }); }
      }
    }
    this.bits.draw(g, dt); this.party(dt);
  }
}

// --- Burrow ----------------------------------------------------------------------------------------------------------
export class Burrow extends Board {
  constructor(p, env) { super(p, env); this.reset(true); }
  reset(first) { this.s = burrow.start(this.p); this.old = null; this.f = 1; this.n = 0; this.legs = []; this.q = []; this.sink = 0; this.shake = 0; this.plug = 0; if (!first) this.log.push('restart'); this.tips(); }
  get touched() { return this.n > 0; }
  get stuck() { return !this.over && ![0, 1, 2, 3].some(d => burrow.to(this.p, this.s, d) >= 0); }
  tips() { const all = this.s.got === burrow.all(this.p); this.env.tip(this.over ? '' : this.stuck ? 'Stuck! Restart to try again.' : all ? 'The hole is open. Down you go!' : this.n < 2 ? 'Eat every egg, then leave by the hole. Each egg makes you longer.' : ''); }
  go(d, quiet) {
    if (this.over) return; if (this.f < 0.7) { if (this.q.length < 2) this.q.push(d); return; } const p = this.p, n = burrow.step(p, this.s, d); if (!n) { this.nope(d); return; }
    this.env.begin(); this.n++; this.old = this.s; const ate = n.got !== this.s.got; this.s = n; this.f = 0; if (!quiet) this.log.push('RDLU'[d]); if (ate) this.ate(n.body[0], n.got === burrow.all(p)); else this.env.sfx.step(0.3);
    if (n.got === burrow.all(p) && ate) this.env.sfx.open(); if (burrow.won(p, n)) { this.legs.push(this.env.ms()); this.over = true; this.env.sfx.dive(); } else if (this.stuck) this.env.sfx.nope(); this.tips(); this.env.changed();
  }
  nope(d) { this.shake = 0.25; this.way = d; this.env.sfx.nope(); const x = beside(this.p, this.s.body[0], d); if (this.stuck) return this.tips(); if (x === this.p.exit) this.env.tip('Plugged until every egg is eaten.'); else if (this.s.body.includes(x)) this.env.tip("That's you! Your whole body counts, right to the tip of the tail."); }
  down(x, y) { this.from = [x, y]; this.slid = false; }
  move(x, y) { if (!this.from) return; const dx = x - this.from[0], dy = y - this.from[1], m = Math.max(Math.abs(dx), Math.abs(dy)); if (m < Math.max(24, this.S * 0.55)) return; this.from = [x, y]; this.slid = true; this.go(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3); }
  up() { if (this.from && !this.slid) { const [hx, hy] = this.xy(this.s.body[0]), dx = this.from[0] - hx, dy = this.from[1] - hy, m = Math.max(Math.abs(dx), Math.abs(dy)); if (m > this.S * 0.45 && m < this.S * 1.6 && Math.min(Math.abs(dx), Math.abs(dy)) < this.S * 0.6) this.go(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3); } this.from = null; }
  key(d) { this.go(d); }
  hint() { if (this.over) return; this.hints++; this.log.push('hint'); const w = burrow.solve(this.p, this.s); if (!w) return this.lost(); this.f = 1; this.go(w.path[0]); }
  info() { return [['Moves', this.n], ['Fewest', this.p.sol.length], ['Restarts', this.restarts]]; }
  result() { return { moves: this.n, par: this.p.sol.length, restarts: this.restarts, legs: this.legs }; }
  ground(g) {
    const { W, H, S, p } = this, r = seeded(9), top = this.y - Math.min(46, S * 0.9), w = S * p.w, h = S * p.h; let a = g.createLinearGradient(0, 0, 0, top); a.addColorStop(0, '#7cc8ef'); a.addColorStop(1, '#c9ecf7'); g.fillStyle = a; g.fillRect(0, 0, W, top + 40);
    g.fillStyle = '#ffffffb0'; for (const [x, y, s] of [[0.16, 0.38, 26], [0.78, 0.55, 20]]) { g.beginPath(); g.ellipse(W * x, top * y, s * 2, s * 0.7, 0, 0, TAU); g.ellipse(W * x - s * 0.5, top * y - s * 0.4, s, s * 0.7, 0, 0, TAU); g.ellipse(W * x + s * 0.6, top * y - s * 0.3, s * 0.8, s * 0.6, 0, 0, TAU); g.fill(); }
    const wave = (y, amp, f) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y + Math.sin(x * f) * amp + Math.sin(x * f * 2.3 + 1) * amp * 0.5); g.lineTo(W, H); g.fill(); };
    g.fillStyle = '#7ccf5a'; wave(top - 12, 6, 0.021); g.fillStyle = '#46a94a'; wave(top - 2, 5, 0.026); a = g.createLinearGradient(0, top, 0, H); a.addColorStop(0, '#8a5636'); a.addColorStop(1, '#4f2d22'); g.fillStyle = a; wave(top + 14, 3, 0.034);
    for (let i = 0; i < 70; i++) { const x = r() * W, y = top + 34 + r() * (H - top), s = 2 + r() * 7; g.fillStyle = ['#6b3f2a', '#9b6a45', '#75452e'][i % 3]; g.beginPath(); g.ellipse(x, y, s * 1.4, s, r() * 3, 0, TAU); g.fill(); }
    // Tunnels: one dark edge, one warm floor, with light falling from above
    const open = c => c >= 0 && !p.walls.includes(c), lines = () => { g.beginPath(); for (let c = 0; c < p.w * p.h; c++) if (open(c)) { const [x, y] = this.xy(c); g.moveTo(x, y); g.lineTo(x + 0.01, y); for (const d of [0, 1]) { const n = beside(p, c, d); if (open(n)) { g.moveTo(x, y); g.lineTo(...this.xy(n)); } } } g.stroke(); };
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#2f1a14'; g.lineWidth = S * 1.1; lines(); g.strokeStyle = '#b87a48'; g.lineWidth = S * 0.94; lines(); g.save(); g.translate(0, S * 0.05); g.strokeStyle = '#dda56b'; g.lineWidth = S * 0.82; lines(); g.restore();
    for (let c = 0; c < p.w * p.h; c++) if (open(c) && open(beside(p, c, 0)) && open(beside(p, c, 1)) && open(beside(p, c + 1, 1))) { const [x, y] = this.xy(c); box(g, x, y, S, S, 0, '#dda56b'); }
    for (let c = 0; c < p.w * p.h; c++) { const [x, y] = this.xy(c); if (open(c)) { dot(g, x, y, S * 0.055, '#b87a48'); } else { const q = S * (0.16 + r() * 0.12); g.fillStyle = '#2f1a1455'; g.beginPath(); g.ellipse(x, y + q * 0.25, q * 1.15, q, r(), 0, TAU); g.fill(); g.fillStyle = ['#a88468', '#94705a', '#b8947a'][c % 3]; g.beginPath(); g.ellipse(x, y, q * 1.1, q * 0.9, r(), 0, TAU); g.fill(); dot(g, x - q * 0.3, y - q * 0.3, q * 0.24, '#ffffff40'); } }
    const [x, y] = this.xy(p.exit); dot(g, x, y + S * 0.03, S * 0.44, '#8d5a38'); for (let i = 0; i < 13; i++) { const b = i / 13 * TAU + r() * 0.2; dot(g, x + Math.cos(b) * S * 0.4, y + Math.sin(b) * S * 0.38, S * (0.07 + r() * 0.05), ['#a56d45', '#c48a5a', '#7d4d31'][i % 3]); } this.hole(g, x, y);
  }
  hole(g, x, y) { const S = this.S, a = g.createRadialGradient(x, y + S * 0.08, S * 0.04, x, y, S * 0.36); a.addColorStop(0, '#070304'); a.addColorStop(0.62, '#1a0c0b'); a.addColorStop(1, '#4a2a1d'); g.fillStyle = a; g.beginPath(); g.ellipse(x, y, S * 0.36, S * 0.34, 0, 0, TAU); g.fill(); g.strokeStyle = '#00000060'; g.lineWidth = S * 0.05; g.beginPath(); g.arc(x, y + S * 0.02, S * 0.25, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  draw(g, dt, k) {
    this.t += dt; this.gulp = Math.max(0, this.gulp - dt * 4); this.shake = Math.max(0, this.shake - dt); this.scene(g, k); const { p, S } = this, s = this.s, all = s.got === burrow.all(p), [ex, ey] = this.xy(p.exit);
    if (this.f < 1) { this.f = Math.min(1, this.f + dt / 0.09); } if (this.f >= 0.7 && this.q.length && !this.over) this.go(this.q.shift());
    p.eggs.forEach((c, i) => { if (s.got >> i & 1) return; const [x, y] = this.xy(c); egg(g, x, y + (this.env.calm ? 0 : Math.sin(this.t * 3 + i) * S * 0.02), S * 0.28); });
    this.plug = clamp(this.plug + (all ? dt : -dt) / 0.5, 0, 1); const q = ease(this.plug);
    if (all && !this.over && !this.env.calm) { g.save(); g.globalAlpha = 0.35 + 0.25 * Math.sin(this.t * 6); g.strokeStyle = '#ffd23f'; g.lineWidth = S * 0.07; g.beginPath(); g.arc(ex, ey, S * (0.45 + 0.03 * Math.sin(this.t * 6)), 0, TAU); g.stroke(); g.restore(); }
    if (q < 1) { g.save(); g.globalAlpha = 1 - ease((this.plug - 0.6) / 0.4); g.translate(ex + S * 0.75 * q, ey); g.rotate(q * 2.4); dot(g, 0, S * 0.04, S * 0.37, '#2f1a14'); dot(g, 0, 0, S * 0.33, '#a88468'); dot(g, -S * 0.1, -S * 0.1, S * 0.12, '#c9a88c'); dot(g, S * 0.12, S * 0.1, S * 0.05, '#7d5c48'); dot(g, S * 0.02, S * 0.19, S * 0.035, '#7d5c48'); g.restore(); }
    // The body: every part slides along to where the part in front of it was.
    const f = ease(this.f), now = s.body.map(c => this.xy(c)); let pts = now; if (this.old && this.f < 1) { const was = this.old.body.map(c => this.xy(c)), a = was[0], b = now[0], grew = s.body.length > this.old.body.length, tail = was[was.length - 1]; pts = [[lerp(a[0], b[0], f), lerp(a[1], b[1], f)], ...was.slice(0, -1)]; const l = was[was.length - 2]; pts.push(grew ? tail : [lerp(tail[0], l[0], f), lerp(tail[1], l[1], f)]); }
    if (this.shake) { const [a, b] = DIR[this.way], j = Math.sin(this.shake / 0.25 * Math.PI) * S * 0.13; pts = [[pts[0][0] + a * j, pts[0][1] + b * j], ...pts]; }
    const o = { ...this.look(), round: S * 0.4, tail: 0.66 };          // a chunky tail: the last square counts too, so it has to look taken
    if (this.over && this.f >= 1) {                          // going down: the front end disappears into the dark, the rest follows it in
      const total = measure(pts); this.sink += dt * Math.max(3.2, total / S / 1.1) * S; const gone = this.sink, left = total - gone; if (left > S * 0.12) snake(g, cut(pts, left), S * 0.56, this.env.skin, { ...o, noHead: true });
      if (gone < S * 0.3) { const u = gone / (S * 0.3); g.save(); g.globalAlpha = 1 - u * 0.4; snake(g, pts, S * 0.56, this.env.skin, { ...o, shrink: u }); g.restore(); }
      const a = g.createRadialGradient(ex, ey, S * 0.05, ex, ey, S * 0.36); a.addColorStop(0, 'rgba(7,3,4,1)'); a.addColorStop(0.5, 'rgba(10,5,5,.92)'); a.addColorStop(1, 'rgba(20,10,8,0)'); g.globalAlpha = ease(gone / (S * 0.5)); g.fillStyle = a; g.beginPath(); g.arc(ex, ey, S * 0.36, 0, TAU); g.fill(); g.globalAlpha = 1;
      if (left <= 0 && !this.end) this.finish();
    } else if (!this.over || this.f < 1) snake(g, pts, S * 0.56, this.env.skin, o);
    this.bits.draw(g, dt); this.party(dt, 1.1);
  }
}

export const GAMES = { coil: Coil, burrow: Burrow };
