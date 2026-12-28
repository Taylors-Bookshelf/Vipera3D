// Coil, Burrow and Maze on screen: controls, movement and pictures. The rules are in puzzles.js.
// Each game gets env: { skin, sfx, calm, ms() the clock, begin() start it, won() finished, tip(text), changed() }.
import { coil, burrow, maze, beside, heading, DIR } from './puzzles.js';
import { INK, TAU, Bits, box, clamp, cut, dot, ease, egg, lerp, measure, mix, shell, snake, spring, word } from './paint2d.js';
import { seeded } from './sim.js';
const CONF = ['#ff5b4d', '#ffd23f', '#2fc765', '#46b8ff', '#ffffff', '#a86bff'];

class Board {
  constructor(p, env) { this.p = p; this.env = env; this.bits = new Bits(); this.t = 0; this.gulp = 0; this.legs = []; this.hints = 0; this.end = 0; this.over = false; this.hist = []; this.log = []; }
  layout(W, H, r) { const p = this.p, S = this.S = Math.floor(Math.min(r.w / p.w, r.h / p.h, 92)); this.W = W; this.H = H; this.x = Math.round(r.x + (r.w - S * p.w) / 2); this.y = Math.round(r.y + (r.h - S * p.h) / 2); this.back = null; }
  xy(c) { return [this.x + (c % this.p.w + 0.5) * this.S, this.y + (Math.floor(c / this.p.w) + 0.5) * this.S]; }
  cell(x, y) { const a = Math.floor((x - this.x) / this.S), b = Math.floor((y - this.y) / this.S); return a < 0 || b < 0 || a >= this.p.w || b >= this.p.h ? -1 : b * this.p.w + a; }
  // The still part of the picture is painted once per size.
  scene(g, k) { if (!this.back) { const c = this.back = document.createElement('canvas'); c.width = this.W * k; c.height = this.H * k; const b = c.getContext('2d'); b.scale(k, k); this.ground(b); } g.drawImage(this.back, 0, 0, this.W, this.H); }
  ate(c, gold) { this.legs.push(this.env.ms()); this.gulp = 1; const [x, y] = this.xy(c); this.bits.add(x, y, gold ? CONF : ['#fffaf0', '#ffe2a0', '#ff8a5c'], 12, this.S * 3.4, { size: this.S * 0.09 }); this.env.sfx.drop(); }
  finish() { this.over = true; this.end = 0.001; this.env.sfx.victory(); this.env.changed(); }
  party(dt, after = 1.5) { if (!this.end) return; const was = this.end; this.end += dt; if (!this.env.calm && Math.floor(was * 9) !== Math.floor(this.end * 9) && this.end < 1.1) this.bits.add(this.x + Math.random() * this.S * this.p.w, this.y + Math.random() * this.S * this.p.h * 0.6, CONF, 8, 230, { square: true, life: 1.5, size: 5 }); if (was < after && this.end >= after) this.env.won(); }
  look() { const e = this.env; return { t: e.calm ? 0.5 : this.t, gulp: this.gulp, still: e.calm }; }
}

// --- Coil ------------------------------------------------------------------------------------------------------------
export class Coil extends Board {
  constructor(p, env) { super(p, env); this.reset(true); }
  reset(first) { this.path = []; this.drawn = []; this.len = 0; this.hatch = 0; this.hist = []; this.legs = []; if (!first) this.log.push('restart'); this.tips(); }
  get head() { return this.path[this.path.length - 1]; }
  tips() { const p = this.p, n = coil.got(p, this.path), left = coil.size(p) - this.path.length; this.env.tip(!this.path.length ? 'Tap the egg to hatch your snake.' : this.over ? '' : this.path.length < 3 ? 'Now drag it over every square, eggs in order.' : n === p.eggs.length - 1 ? left > 1 ? `The last egg opens when every square is covered. ${left - 1} to go.` : 'Now the golden egg!' : ''); }
  set(path) {
    if (this.over || path === this.path) return; const p = this.p, n0 = coil.got(p, this.path), n1 = coil.got(p, path), grew = path.length > this.path.length; this.path = path; if (path.length > this.drawn.length || !this.drawn.slice(0, path.length).every((c, i) => c === path[i])) { this.drawn = path; this.len = Math.min(this.len, path.length - 1); }
    if (grew) { this.env.sfx.step(path.length / coil.size(p)); if (n1 > n0) this.ate(path[path.length - 1], n1 === p.eggs.length); } else this.legs.length = Math.min(this.legs.length, Math.max(0, n1 - 1));
    if (coil.won(p, path)) this.finish(); this.tips(); this.env.changed();
  }
  mark() { this.hist.push(this.path); if (this.hist.length > 200) this.hist.shift(); }
  crack() { if (this.path.length) return; this.hatch = 0.001; this.path = this.drawn = [this.p.eggs[0]]; this.env.begin(); this.env.sfx.crack(); this.log.push('hatch'); this.tips(); this.env.changed(); }
  down(x, y) { this.last = [x, y]; const c = this.cell(x, y); if (!this.path.length) { const [a, b] = this.xy(this.p.eggs[0]); if (Math.hypot(x - a, y - b) < this.S * 0.9) this.crack(); return; } this.mark(); this.reach(c); }
  move(x, y) { if (!this.last) return; const [a, b] = this.last, n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / (this.S / 4))); for (let i = 1; i <= n; i++) this.reach(this.cell(lerp(a, x, i / n), lerp(b, y, i / n))); this.last = [x, y]; }
  up() { this.last = null; if (this.hist.length && this.hist[this.hist.length - 1] === this.path) this.hist.pop(); else if (this.path.length) this.log.push(this.path.length); }
  reach(c) {                                                 // go to the square under the finger, cutting one corner if it skipped diagonally
    if (c < 0 || !this.path.length || this.over) return; const p = this.p, w = p.w; let next = coil.put(p, this.path, c);
    if (next === this.path && c !== this.head) { const h = this.head, dx = c % w - h % w, dy = Math.floor(c / w) - Math.floor(h / w); if (Math.abs(dx) + Math.abs(dy) === 2 && dx && dy) for (const m of [h + dx, h + dy * w]) { const a = coil.put(p, this.path, m), b = a.length > this.path.length ? coil.put(p, a, c) : a; if (b.length === this.path.length + 2) { this.set(a); next = b; break; } } }
    const n = this.path.length; if (next === this.path && n > 2 && c === this.path[n - 3]) next = this.path.slice(0, -2);      // dragging back round a corner
    if (next === this.path && c !== this.head && this.path.includes(c) && heading(p, this.head, c) >= 0) this.env.tip('That square is taken. To step back, drag back along the body or tap Undo.');
    this.set(next);
  }
  key(d) { if (!this.path.length) return this.crack(); const c = beside(this.p, this.head, d); if (c < 0) return; const n = coil.put(this.p, this.path, c), back = this.path.length > 1 && c === this.path[this.path.length - 2]; if (n.length < this.path.length && !back) return; if (n !== this.path) { this.mark(); this.set(n); } }
  undo() { if (this.over || !this.hist.length) return; this.log.push('undo'); this.set(this.hist.pop()); }
  hint() { if (this.over) return; if (!this.path.length) return this.crack(); const ok = coil.right(this.p, this.path); this.hints++; this.mark(); this.log.push('hint'); if (ok < this.path.length) { this.set(this.path.slice(0, ok)); this.env.tip('It went wrong after here, so I wound it back.'); } else { let q = this.path; for (let i = 0; i < 3; i++) q = coil.put(this.p, q, this.p.sol[q.length]); this.set(q); } }
  info() { return [['Covered', Math.max(0, this.path.length) + '/' + coil.size(this.p)]]; }
  result() { return { moves: coil.size(this.p), legs: this.legs }; }
  ground(g) {
    const { W, H, S, p } = this, w = S * p.w, h = S * p.h, r = seeded(5); g.fillStyle = '#ffc04d'; g.fillRect(0, 0, W, H);
    g.lineCap = 'round'; for (let i = 0; i < 90; i++) { const a = r() * TAU, d = Math.max(w, h) * (0.62 + r() * 0.5), q = 0.12 + r() * 0.22; g.strokeStyle = ['#ffce70', '#f6ac34', '#ffd88a'][i % 3]; g.lineWidth = 5 + r() * 6; g.beginPath(); g.arc(this.x + w / 2, this.y + h / 2, d, a, a + q); g.stroke(); }
    box(g, this.x - 13, this.y - 7, w + 26, h + 26, 30, '#c97a17'); box(g, this.x - 13, this.y - 13, w + 26, h + 26, 30, '#fff0cc');
    for (let c = 0; c < p.w * p.h; c++) { const [x, y] = this.xy(c); if (p.rocks.includes(c)) { const q = S * 0.4; box(g, x - q, y - q * 0.72, q * 2, q * 1.72, q * 0.6, '#8b6a4a'); box(g, x - q, y - q, q * 2, q * 1.7, q * 0.62, '#b99772'); g.fillStyle = '#d3b590'; g.beginPath(); g.ellipse(x - q * 0.28, y - q * 0.52, q * 0.42, q * 0.2, -0.3, 0, TAU); g.fill(); dot(g, x + q * 0.4, y + q * 0.1, q * 0.13, '#8b6a4a'); dot(g, x + q * 0.1, y + q * 0.32, q * 0.09, '#8b6a4a'); } else { box(g, x - S * 0.46, y - S * 0.46, S * 0.92, S * 0.92, S * 0.2, '#f1d59c'); box(g, x - S * 0.46, y - S * 0.42, S * 0.92, S * 0.88, S * 0.2, '#ffe2a8'); } }
  }
  draw(g, dt, k) {
    this.t += dt; this.gulp = Math.max(0, this.gulp - dt * 4); this.scene(g, k); const { p, S } = this, skin = this.env.skin, first = p.eggs[0], [ex, ey] = this.xy(first);
    // The body chases the path: quickly forwards, faster when winding back.
    const want = this.path.length - 1; if (this.len < want) this.len = Math.min(want, this.len + dt * Math.max(16, (want - this.len) * 14)); else if (this.len > want) { this.len = Math.max(want, this.len - dt * Math.max(26, (this.len - want) * 12)); } if (this.len === want) this.drawn = this.path;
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
  reset(first) { this.s = burrow.start(this.p); this.old = null; this.f = 1; this.hist = []; this.legs = []; this.q = []; this.sink = 0; this.shake = 0; this.plug = 0; if (!first) this.log.push('restart'); this.tips(); }
  get stuck() { return !this.over && ![0, 1, 2, 3].some(d => burrow.to(this.p, this.s, d) >= 0); }
  tips() { const all = this.s.got === burrow.all(this.p); this.env.tip(this.over ? '' : this.stuck ? 'No room to move. Undo a few steps and try another way.' : all ? 'The hole is open. Down you go!' : this.hist.length < 2 ? 'Eat every egg, then leave by the hole. Each egg makes you longer.' : ''); }
  go(d, quiet) {
    if (this.over) return; if (this.f < 0.7) { if (this.q.length < 2) this.q.push(d); return; } const p = this.p, n = burrow.step(p, this.s, d); if (!n) { this.nope(d); return; }
    this.env.begin(); this.hist.push(this.s); this.old = this.s; const ate = n.got !== this.s.got; this.s = n; this.f = 0; if (!quiet) this.log.push('RDLU'[d]); if (ate) this.ate(n.body[0], n.got === burrow.all(p)); else this.env.sfx.step(0.3);
    if (n.got === burrow.all(p) && ate) this.env.sfx.open(); if (burrow.won(p, n)) { this.legs.push(this.env.ms()); this.over = true; this.env.sfx.dive(); } this.tips(); this.env.changed();
  }
  nope(d) { this.shake = 0.25; this.way = d; this.env.sfx.nope(); const x = beside(this.p, this.s.body[0], d); if (x === this.p.exit) this.env.tip('Plugged until every egg is eaten.'); else if (this.s.body.includes(x)) this.env.tip("That's you! Your whole body counts, right to the tip of the tail."); }
  down(x, y) { this.from = [x, y]; this.slid = false; }
  move(x, y) { if (!this.from) return; const dx = x - this.from[0], dy = y - this.from[1], m = Math.max(Math.abs(dx), Math.abs(dy)); if (m < Math.max(24, this.S * 0.55)) return; this.from = [x, y]; this.slid = true; this.go(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3); }
  up() { if (this.from && !this.slid) { const [hx, hy] = this.xy(this.s.body[0]), dx = this.from[0] - hx, dy = this.from[1] - hy, m = Math.max(Math.abs(dx), Math.abs(dy)); if (m > this.S * 0.45 && m < this.S * 1.6 && Math.min(Math.abs(dx), Math.abs(dy)) < this.S * 0.6) this.go(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 0 : 2 : dy > 0 ? 1 : 3); } this.from = null; }
  key(d) { this.go(d); }
  undo() { if (this.over || !this.hist.length) return; this.s = this.hist.pop(); this.old = null; this.f = 1; this.q = []; let n = 0; for (let g = this.s.got; g; g >>= 1) n += g & 1; this.legs.length = Math.min(this.legs.length, n); this.log.push('undo'); this.env.sfx.click(); this.tips(); this.env.changed(); }
  hint() { if (this.over) return; this.hints++; this.log.push('hint'); let w = burrow.solve(this.p, this.s), n = 0; while (!w && this.hist.length) { this.undo(); n++; w = burrow.solve(this.p, this.s); } if (n) { this.env.tip(`There was no way out from there, so I went back ${n} ${n === 1 ? 'step' : 'steps'}.`); return; } this.f = 1; this.go(w.path[0]); }
  info() { return [['Moves', this.hist.length], ['Best possible', this.p.sol.length]]; }
  result() { return { moves: this.hist.length, par: this.p.sol.length, legs: this.legs }; }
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
    if (this.f < 1) { this.f = Math.min(1, this.f + dt / 0.1); } if (this.f >= 0.7 && this.q.length && !this.over) this.go(this.q.shift());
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

// --- Maze ------------------------------------------------------------------------------------------------------------
const PACE = 7.5;                                          // squares a second
export class Maze extends Board {
  // The snake sits on a square (to < 0) or slides from `at` to `to`, with f saying how far. It never turns round.
  // What it does next comes from the squares your finger has drawn, then from arrow keys, then from where your finger is.
  constructor(p, env) { super(p, env); this.reset(true); }
  reset(first) {
    const p = this.p; this.par ??= maze.solve(p).turns; this.cells = [p.start]; this.turns = 0; this.got = 0; this.to = -1; this.f = 0; this.d = -1;
    this.route = []; this.keys = []; this.tap = -1; this.taps = 0; this.aim = null; this.on = -1; this.loose = true; this.said = false; this.stray = []; this.drawn = new Set(); this.trail = []; this.hist = []; this.legs = []; this.gate = 0; this.tilt = -1; if (!first) this.log.push('restart'); this.tips();
  }
  get at() { return this.cells[this.cells.length - 1]; }
  get resting() { return this.to < 0 && !this.over; }
  get fresh() { return this.cells.length < 2; }                                              // still on the first square
  tips() { const all = this.got === maze.all(this.p); this.env.tip(this.over ? '' : this.fresh && this.to < 0 ? matchMedia('(pointer: coarse)').matches ? "Lead the snake with your finger. It can't turn round, so plan your way." : "Drag the snake, or hold the arrow keys. It can't turn round, so plan your way." : all ? 'The gate is open!' : ''); }
  go(x) { const p = this.p, d = heading(p, this.at, x); this.env.begin(); if (d !== this.d) { if (this.d >= 0) { this.turns++; this.env.sfx.step(0.35); } this.log.push('RDLU'[d]); } this.d = d; this.to = x; this.f = 0; this.env.changed(); }
  stuck() { this.said = this.to >= 0; this.env.tip("It can't turn round. Find another way on."); }       // stays up until the square after the one it's sliding to
  // On a square: which one next?
  choose() {
    const p = this.p, open = maze.ways(p, this.at, this.d, this.got), to = d => beside(p, this.at, d);
    if (this.route.length) { const x = this.route.shift(); if (open.some(d => to(d) === x)) return this.go(x); this.route = []; }
    const key = [this.tap, ...this.keys].find(d => open.includes(d)); if (key !== undefined) { if (key === this.tap) this.tap = -1; return this.go(to(key)); } if (!this.keys.length) this.tap = -1;
    if (this.aim) { const [x, y] = this.xy(this.at), a = (this.aim[0] - x) / this.S, b = (this.aim[1] - y) / this.S, d = open.find(d => { const along = a * DIR[d][0] + b * DIR[d][1]; return along > 0.6 && along > Math.abs(a * DIR[d][1]) + Math.abs(b * DIR[d][0]); }); if (d !== undefined) this.go(to(d)); }
  }
  slide(dt) {
    let go = dt * PACE; for (let i = 0; i < 40 && go > 0 && !this.over; i++) {
      if (this.to < 0) { this.choose(); if (this.to < 0) return; } const m = Math.min(go, 1 - this.f); go -= m; this.f += m; if (this.f < 1 - 1e-6) return;
      this.cells.push(this.to); this.to = -1; this.reach();
    }
  }
  reach() {
    const p = this.p, c = this.at; if (this.trail[0] === c) this.trail.shift(); else this.trail = []; if (this.tap >= 0 && ++this.taps > 2) this.tap = -1;
    const e = p.eggs.indexOf(c); if (e >= 0 && !(this.got >> e & 1)) { this.got |= 1 << e; this.ate(c, this.got === maze.all(p)); if (this.got === maze.all(p)) this.env.sfx.open(); }
    if (this.said) this.said = false; else this.tips(); if (c === p.exit) { this.legs.push(this.env.ms()); this.finish(); return; } this.env.changed();
  }
  // Where it will be after each square of the route: [square, heading, the square before, eggs]. The first one can't be changed any more.
  plan() {
    const p = this.p, eat = (got, c) => { const e = p.eggs.indexOf(c); return e < 0 ? got : got | 1 << e; }, now = this.to >= 0 ? this.to : this.at, all = [[now, this.d, this.to >= 0 ? this.at : this.cells[this.cells.length - 2] ?? -1, eat(this.got, now)]];
    for (const x of this.route) { const [c, , , got] = all[all.length - 1]; all.push([x, heading(p, c, x), c, eat(got, x)]); } return all;
  }
  // Your finger: every square it crosses is added to the way to go, and going back takes squares off again until the snake has
  // passed them. Slipping over a hedge adds nothing, and when it comes back it's picked up again, as long as the way there is no
  // longer than the slip was. A square only counts once the finger is properly in it, because a wrong turn can't be taken back;
  // the ones it brushed on the way (drawn) fill in a quick bend.
  lead(x, y) {
    const p = this.p, u = (x - this.x) / this.S, v = (y - this.y) / this.S, X = clamp(Math.floor(u), 0, p.w - 1), Y = clamp(Math.floor(v), 0, p.h - 1), c = Y * p.w + X; if (c === this.on) return; this.drawn.add(c);
    if (this.on >= 0) { const a = this.on % p.w, b = Math.floor(this.on / p.w); if (X !== a && Math.abs(u - a - 0.5) < 0.64 || Y !== b && Math.abs(v - b - 0.5) < 0.64) return; } this.on = c;
    const r = this.route, all = this.plan(), n = r.length, hop = (k, far) => maze.hop(p, all[k][0], all[k][1], c, all[k][3], far), take = (k, way) => { r.length = k; r.push(...way); this.stray = []; this.drawn.clear(); this.loose = false; };
    if (c === all[n][0]) return take(n, []); if (n && c === all[n][2]) return take(n - 1, []); let way = hop(n, 1); if (way) return take(n, way);
    for (let k = n - 1; k >= 0; k--) if (c === all[k][0]) return take(k, []);
    if (!this.loose && (way = maze.hop(p, all[n][0], all[n][1], c, all[n][3], 30, this.drawn))) return take(n, way);
    const past = this.cells.slice(-9), behind = !n && past.includes(c), [e] = all[n], apart = Math.abs(e % p.w - X) + Math.abs(Math.floor(e / p.w) - Y);
    if (!behind) {
      if (way = hop(n, 2)) return take(n, way); for (let k = n - 1; k >= 0; k--) if (way = hop(k, 2)) return take(k, way);
      if (!this.loose && (way = hop(n, this.stray.some(s => past.includes(s)) ? apart : Math.min(8, 2 + this.stray.length)))) return take(n, way);
    } else if (c === all[0][2]) this.stuck();
    if (!this.loose) this.stray.push(c);
  }
  down(x, y) { if (this.over) return; this.aim = [x, y]; this.on = -1; this.loose = true; this.stray = []; this.drawn.clear(); this.lead(x, y); }
  move(x, y) { if (!this.aim || this.over) return; const [a, b] = this.aim, n = Math.ceil(Math.hypot(x - a, y - b) / this.S * 6) || 1; for (let i = 1; i <= n; i++) this.lead(a + (x - a) * i / n, b + (y - b) * i / n); this.aim = [x, y]; }
  up() { this.aim = null; this.stray = []; }
  key(d) {
    if (this.over) return; this.route = []; this.keys = [d, ...this.keys.filter(k => k !== d)]; this.tap = d; this.taps = 0;
    if (this.d >= 0 && d === (this.d + 2) % 4) { this.tap = -1; this.env.sfx.nope(); this.stuck(); } else if (this.to < 0 && !maze.ways(this.p, this.at, this.d, this.got).includes(d)) this.env.sfx.nope();
  }
  release(d) { this.keys = d === undefined ? [] : this.keys.filter(k => k !== d); }
  undo() { }
  hint() { if (this.over) return; this.hints++; this.log.push('hint'); const [c, d, , got] = this.plan()[0], w = maze.solve(this.p, c, d, got), n = this.turns + w.turns; this.trail = w.cells.slice(this.to >= 0 ? 0 : 1, 11); this.env.tip(n > this.par ? `Follow the gold dots. From here you can finish in ${n} turns.` : 'Follow the gold dots.'); }
  info() { return [['Turns', this.turns], ['Fewest', this.par]]; }
  result() { return { moves: this.turns, par: this.par, legs: this.legs }; }
  headAt() { const a = this.xy(this.at); if (this.to < 0) return a; const b = this.xy(this.to); return [lerp(a[0], b[0], this.f), lerp(a[1], b[1], this.f)]; }
  arrow(d) { const [x, y] = this.xy(this.at); return [x + DIR[d][0] * this.S * 0.84, y + DIR[d][1] * this.S * 0.84]; }
  layout(W, H, r) { const S = Math.min(r.w / (this.p.w + 0.35), r.h / (this.p.h + 1.7), 84), w = S * this.p.w, h = S * this.p.h; super.layout(W, H, { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h }); }
  ground(g) {
    const { W, H, S, p } = this, w = S * p.w, h = S * p.h, r = seeded(3); g.fillStyle = '#7fcb62'; g.fillRect(0, 0, W, H); for (let i = -2; i < W / 60 + 2; i += 2) { g.fillStyle = '#8ad56c'; g.fillRect(i * 60, 0, 60, H); }
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, c = ['#ffffff', '#ffd23f', '#ff9ec4'][i % 3]; for (let k = 0; k < 5; k++) dot(g, x + Math.cos(k * 1.257) * 3, y + Math.sin(k * 1.257) * 3, 2.1, c); dot(g, x, y, 1.8, '#f0a020'); }
    const X = this.x - S * 0.14, Y = this.y - S * 0.14, B = S * 0.28, paths = (dy = 0) => { g.beginPath(); for (let c = 0; c < p.w * p.h; c++) { const [x, y] = this.xy(c); for (const d of [0, 1]) if (p.open[c] >> d & 1) { const [a, b] = this.xy(beside(p, c, d)); g.moveTo(x, y + dy); g.lineTo(a, b + dy); } } const [a, b] = this.xy(p.exit), [u, v] = this.xy(p.start); g.moveTo(a, b + dy); g.lineTo(a, b - S * 0.95 + dy); g.moveTo(u, v + dy); g.lineTo(u, v + S * 0.95 + dy); g.stroke(); };
    box(g, X, Y + S * 0.16, w + B, h + B, S * 0.4, '#0f4a2b'); box(g, X, Y, w + B, h + B, S * 0.4, '#2f9f4f'); g.save(); g.beginPath(); g.roundRect(X, Y, w + B, h + B, S * 0.4); g.clip(); for (let i = 0; i < w * h / 70; i++) { const x = X + r() * (w + B), y = Y + r() * (h + B), q = S * (0.05 + r() * 0.06); g.fillStyle = ['#3fb45c', '#27894a', '#57c46a', '#228045'][i % 4]; g.beginPath(); g.ellipse(x, y, q * 1.3, q * 0.8, r() * 3, 0, TAU); g.fill(); } for (let i = 0; i < 26; i++) dot(g, X + r() * w, Y + r() * h, S * 0.045, i % 2 ? '#ffe9f2' : '#ffd23f'); g.restore();
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#0f4a2b'; g.lineWidth = S * 0.76; paths(-S * 0.03); g.strokeStyle = '#d5cf93'; g.lineWidth = S * 0.66; paths(S * 0.02); g.strokeStyle = '#f3efc6'; g.lineWidth = S * 0.6; paths(S * 0.05);
    for (let i = 0; i < w * h / 160; i++) { const c = Math.floor(r() * p.w * p.h), [x, y] = this.xy(c); dot(g, x + (r() - 0.5) * S * 0.5, y + (r() - 0.5) * S * 0.5, S * 0.022, '#cfc78c'); }
  }
  draw(g, dt, k) {
    this.t += dt; this.gulp = Math.max(0, this.gulp - dt * 4); const { p, S } = this;
    this.slide(dt);
    this.scene(g, k); p.eggs.forEach((c, i) => { if (this.got >> i & 1) return; const [x, y] = this.xy(c); egg(g, x, y, S * 0.24, { spot: '#ff5b4d', tilt: this.env.calm ? 0 : Math.sin(this.t * 3 + i * 2) * 0.12 }); });
    this.trail.forEach((c, i) => { const [x, y] = this.xy(c); dot(g, x, y, S * 0.15, INK); dot(g, x, y, S * 0.1, '#ffd23f'); });
    // Arrows on the floor show the ways to set off, and after a hint, the way on
    if (this.resting && !this.aim && (this.fresh || this.trail.length)) for (const d of maze.ways(p, this.at, this.d, this.got)) { const [x, y] = this.arrow(d), best = this.trail[0] === beside(p, this.at, d), b = this.env.calm ? 0 : Math.sin(this.t * 6) * S * 0.035, q = S * 0.27; g.save(); g.translate(x + DIR[d][0] * b, y + DIR[d][1] * b); dot(g, 0, S * 0.045, q * 1.12, '#11323c60'); dot(g, 0, 0, q * 1.12, INK); dot(g, 0, 0, q * 0.94, best ? '#ffd23f' : '#ffffff'); g.rotate(d * Math.PI / 2); g.strokeStyle = best ? INK : '#ff5b4d'; g.lineWidth = S * 0.09; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-q * 0.24, -q * 0.44); g.lineTo(q * 0.3, 0); g.lineTo(-q * 0.24, q * 0.44); g.stroke(); g.restore(); }
    // The snake, trailing back through the squares it came from
    const u = this.xy(p.start); let pts = [[u[0], u[1] + S * 1.3], ...this.cells.map(c => this.xy(c))]; if (this.to >= 0) pts.push(this.headAt()); if (this.end) { const e = this.xy(p.exit), q = Math.min(1, this.end / 0.9); pts.push([e[0], e[1] - q * (this.y + S * 5)]); }
    let n = 0; for (let g2 = this.got; g2; g2 >>= 1) n += g2 & 1; snake(g, cut(pts.reverse(), S * (1.35 + 0.5 * n)), S * 0.42, this.env.skin, { ...this.look(), round: S * 0.34 });
    // The gate: two leaves that swing open once the eggs are in
    const all = this.got === maze.all(p); this.gate = clamp(this.gate + (all ? dt : -dt) / 0.6, 0, 1); const [ex, ey] = this.xy(p.exit), y = ey + S * 0.5, a = spring(this.gate) * 1.35; for (const s of [-1, 1]) { g.save(); g.translate(ex + s * S * 0.36, y); dot(g, 0, 0, S * 0.1, INK); dot(g, 0, 0, S * 0.065, '#ffd23f'); g.scale(-s, 1); g.rotate(-a); g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = S * 0.15; g.beginPath(); g.moveTo(S * 0.08, 0); g.lineTo(S * 0.33, 0); g.stroke(); g.strokeStyle = all ? '#ffd23f' : '#ff5b4d'; g.lineWidth = S * 0.085; g.stroke(); g.restore(); }
    this.bits.draw(g, dt); this.party(dt, 1.2);
  }
}
export const GAMES = { coil: Coil, burrow: Burrow, maze: Maze };
