// Everything painted on a canvas: the circuit board, the light map that makes its traces run, and the backdrop.
import * as T from 'three';
import { seeded } from './sim.js';
const TAU = Math.PI * 2;
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c, srgb = true, repeat = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };

// Lay traces on a 64 x 64 wrapped grid without ever crossing, the way a real board is routed.
function route(rand) {
  const N = 64, used = new Uint8Array(N * N), diag = new Uint8Array(N * N), w = x => (x + N) % N, id = (x, y) => w(y) * N + w(x);
  const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], paths = [], parts = [];
  const take = (x, y, W, H) => { for (let j = -1; j <= H; j++) for (let i = -1; i <= W; i++) if (used[id(x + i, y + j)]) return false; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) used[id(x + i, y + j)] = 1; parts.push([x, y, W, H]); return true; };
  for (let i = 0; i < 26; i++) take(Math.floor(rand() * N), Math.floor(rand() * N), 3 + Math.floor(rand() * 5), 2 + Math.floor(rand() * 4));
  const walk = (x, y, moves, min) => {
    const p = [[x, y]], ids = [id(x, y)], ds = []; if (used[ids[0]]) return 0;
    for (const m of moves) { const [dx, dy] = DIR[m], nx = x + dx, ny = y + dy, k = id(nx, ny); if (used[k] || ids.includes(k)) break; if (dx && dy) { const c = id(Math.min(x, nx), Math.min(y, ny)); if (diag[c]) break; ds.push(c); } x = nx; y = ny; p.push([x, y]); ids.push(k); }
    if (p.length < min) return 0; ids.forEach(k => used[k] = 1); ds.forEach(k => diag[k] = 1); paths.push(p); return p.length;
  };
  for (let n = 0; n < 520; n++) {
    let d = Math.floor(rand() * 4) * 2; const moves = [], long = n < 90 ? 60 : 26;
    while (moves.length < long) { const run = 2 + Math.floor(rand() * 9); for (let i = 0; i < run; i++) moves.push(d); d = (d + (rand() < 0.5 ? 1 : 7)) % 8; }
    const x = Math.floor(rand() * N), y = Math.floor(rand() * N), [sx, sy] = DIR[(moves[0] + 2) % 8], lanes = n < 90 ? 2 + Math.floor(rand() * 5) : 1;
    for (let k = 0; k < lanes; k++) if (!walk(x + sx * k, y + sy * k, moves, 5)) break;
  }
  return { paths, parts };
}
// Two maps that tile: `map` is the colour, `lit` holds red = how far along its trace, green = trace here, blue = trace phase.
export function board(size) {
  const rand = seeded(23), { paths, parts } = route(rand), [c, g] = canvas(size), [c2, l] = canvas(size), u = size / 64;
  const wrap = f => { for (const x of [-size, 0, size]) for (const y of [-size, 0, size]) { for (const k of [g, l]) { k.save(); k.translate(x, y); } f(); for (const k of [g, l]) k.restore(); } };
  g.fillStyle = '#0d6f66'; g.fillRect(0, 0, size, size); l.fillStyle = '#000'; l.fillRect(0, 0, size, size);
  for (let i = 0; i < 40; i++) { const x = rand() * size, y = rand() * size, w = (6 + rand() * 16) * u, h = (5 + rand() * 14) * u; g.fillStyle = i % 2 ? '#0b665f' : '#10786d'; wrap(() => { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, u * 1.4); g.fill(); }); }
  for (const k of [g, l]) k.lineCap = k.lineJoin = 'round';
  const line = (k, p, w, s) => { k.strokeStyle = s; k.lineWidth = w; k.beginPath(); p.forEach((q, i) => k[i ? 'lineTo' : 'moveTo'](q[0], q[1])); k.stroke(); };
  for (const path of paths) {
    const p = path.map(([x, y]) => [(x + 0.5) * u, (y + 0.5) * u]), phase = Math.floor(rand() * 255), wide = rand() < 0.16 ? 0.5 : 0.3;
    wrap(() => {
      const b = p.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])], [1e9, 1e9, -1e9, -1e9]), m = g.getTransform(); if (b[2] + m.e < -u || b[3] + m.f < -u || b[0] + m.e > size + u || b[1] + m.f > size + u) return;
      line(g, p.map(q => [q[0] + u * 0.07, q[1] + u * 0.1]), u * (wide + 0.1), '#0a5550'); line(g, p, u * wide, '#1f9a88'); line(g, p, u * wide * 0.4, '#2cb09b');
      for (let i = 0; i < p.length - 1; i++) line(l, [p[i], p[i + 1]], u * wide * 1.15, `rgb(${Math.round(255 * i / 64)},255,${phase})`);
      for (const q of [p[0], p[p.length - 1]]) { g.fillStyle = '#0a5550'; g.beginPath(); g.arc(q[0] + u * 0.06, q[1] + u * 0.09, u * 0.43, 0, TAU); g.fill(); g.fillStyle = '#3aa894'; g.beginPath(); g.arc(q[0], q[1], u * 0.38, 0, TAU); g.fill(); g.fillStyle = '#083f3d'; g.beginPath(); g.arc(q[0], q[1], u * 0.17, 0, TAU); g.fill(); }
    });
  }
  // Footprints for parts that aren't there: a pale outline with two rows of dull pads.
  for (const [x, y, w, h] of parts) wrap(() => {
    const X = (x + 0.25) * u, Y = (y + 0.25) * u, W = (w - 0.5) * u, H = (h - 0.5) * u; g.fillStyle = '#0b5f59'; g.beginPath(); g.roundRect(X, Y, W, H, u * 0.3); g.fill(); g.strokeStyle = '#7fc9ba'; g.globalAlpha = 0.55; g.lineWidth = u * 0.1; g.stroke(); g.globalAlpha = 1;
    for (let i = 0; i < w; i++) for (const s of [0, 1]) { g.fillStyle = '#a48f55'; g.beginPath(); g.roundRect((x + i + 0.32) * u, Y + (s ? H - u * 0.62 : u * 0.14), u * 0.36, u * 0.48, u * 0.08); g.fill(); }
  });
  return { map: texture(c), lit: texture(c2, false) };
}

// The far side of the machine: a violet room full of soft lights and huge, dim circuitry.
export function backdrop(W) {
  const H = W / 2, rand = seeded(5), [c, g] = canvas(W, H), k = g.createLinearGradient(0, 0, 0, H);
  [[0, '#23104f'], [0.35, '#3a1a78'], [0.55, '#4b2590'], [0.75, '#2a1b74'], [1, '#141046']].forEach(s => k.addColorStop(...s)); g.fillStyle = k; g.fillRect(0, 0, W, H);
  const wrap = f => { for (const x of [-W, 0, W]) { g.save(); g.translate(x, 0); f(); g.restore(); } };
  const blob = (x, y, r, color, a) => wrap(() => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, color); q.addColorStop(1, color + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; });
  for (const [x, y, r, color, a] of [[0.12, 0.42, 0.22, '#ff4fb0', 0.55], [0.36, 0.66, 0.26, '#2fd8ff', 0.42], [0.6, 0.35, 0.24, '#ff8a4f', 0.4], [0.82, 0.6, 0.28, '#b04fff', 0.6], [0.95, 0.25, 0.18, '#35ffd0', 0.32], [0.48, 0.15, 0.2, '#5a6bff', 0.5]]) blob(x * W, y * H, r * W, color, a);
  const u = W / 96; g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < 120; i++) {                          // circuitry on the walls
    let x = rand() * W, y = H * (0.12 + rand() * 0.76), d = Math.floor(rand() * 8); const p = [[x, y]]; for (let j = 0; j < 4; j++) { const n = (1 + rand() * 5) * u; x += Math.cos(d * TAU / 8) * n; y += Math.sin(d * TAU / 8) * n; p.push([x, y]); d = (d + (rand() < 0.5 ? 1 : 7)) % 8; }
    const color = ['#8f7bff', '#ff8fd6', '#6fe6ff'][i % 3]; wrap(() => { g.globalAlpha = 0.2; g.strokeStyle = color; g.lineWidth = u * (i % 5 ? 0.16 : 0.34); g.beginPath(); p.forEach((q, j) => g[j ? 'lineTo' : 'moveTo'](...q)); g.stroke(); g.globalAlpha = 0.45; g.fillStyle = color; g.beginPath(); g.arc(...p[4], u * 0.3, 0, TAU); g.fill(); g.globalAlpha = 1; });
  }
  for (let i = 0; i < 260; i++) { const r = (0.1 + rand() ** 4 * 1.6) * u, y = H * (0.05 + rand() * 0.9); blob(rand() * W, y, r * 2.4, ['#ffffff', '#ffd9a0', '#9fe8ff', '#ffb0e6'][i % 4], 0.5); }
  return texture(c, true, false);
}
export function softDot() { const [c, g] = canvas(64), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#ffffffb0'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return texture(c, false, false); }
