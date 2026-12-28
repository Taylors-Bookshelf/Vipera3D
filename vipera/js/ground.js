// Ground painting for every world after the first: a tiling base texture, plus an atlas of larger details that are laid
// flat on the planet one by one, so they never stretch or show a seam.
import * as T from 'three';
import { seeded } from './sim.js';
const TAU = Math.PI * 2;
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const texture = (c, srgb = true, repeat = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
export const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`;
export const shade = (h, k) => css(mix(rgb(h), k < 0 ? [10, 8, 30] : [255, 255, 255], Math.abs(k)));
const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// --- Tiling fields ---------------------------------------------------------------------------
// Smooth noise that wraps every n cells.
function noise(n, rand) {
  const g = Float32Array.from({ length: n * n }, () => rand());
  return (x, y) => { x = (x % n + n) % n; y = (y % n + n) % n; const i = Math.floor(x), j = Math.floor(y), i1 = (i + 1) % n, j1 = (j + 1) % n; let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = g[j * n + i], b = g[j * n + i1], c = g[j1 * n + i], d = g[j1 * n + i1]; return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v; };
}
// Irregular stones that wrap: how near the middle, how near the edge, and which stone.
function cells(n, rand, wild = 0.8) {
  const P = Array.from({ length: n * n }, () => [0.5 + (rand() - 0.5) * wild, 0.5 + (rand() - 0.5) * wild, rand()]), out = [0, 0, 0];
  return (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); let a = 9, b = 9, id = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = P[((cy + j) % n + n) % n * n + ((cx + i) % n + n) % n], dx = cx + i + p[0] - x, dy = cy + j + p[1] - y, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d; }
    out[0] = a; out[1] = b - a; out[2] = id; return out; };
}
// Paint every pixel of a tile. f gets (u, v) from 0 to 1 and returns [r, g, b] and writes glow into lit.
function pixels(size, f) {
  const [c, g] = canvas(size), [c2, l] = canvas(size), a = g.createImageData(size, size), b = l.createImageData(size, size), lit = [0, 0]; let k = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { lit[0] = lit[1] = 0; const q = f(x / size, y / size, lit); a.data[k] = q[0]; a.data[k + 1] = q[1]; a.data[k + 2] = q[2]; b.data[k] = lit[1] * 255; b.data[k + 1] = lit[0] * 255; a.data[k + 3] = b.data[k + 3] = 255; k += 4; }
  g.putImageData(a, 0, 0); l.putImageData(b, 0, 0); return [c, g, c2, l];
}
const tile = (g, size, f) => { for (const x of [-size, 0, size]) for (const y of [-size, 0, size]) { g.save(); g.translate(x, y); f(g); g.restore(); } };

// --- Base textures ---------------------------------------------------------------------------
// Each returns { map, lit }. In lit, green is how much the spot glows and red offsets its rhythm.
const finish = ([c, , c2]) => ({ map: texture(c), lit: texture(c2, false) });
export const BASE = {
  // Loose soil, sand, snow, grass: soft patches of three tones with sparse flecks.
  soft(size, { a, b, c, fleck = 0, scale = 6, grain = 0.06, ripple = 0, seed = 1 }) {
    const r = seeded(seed), n1 = noise(scale, r), n2 = noise(scale * 4, r), n3 = noise(128, r), A = rgb(a), B = rgb(b), Cc = rgb(c);
    const out = pixels(size, (u, v) => {
      const h = n1(u * scale, v * scale) * 0.65 + n2(u * scale * 4, v * scale * 4) * 0.35; let q = mix(A, B, st(0.42, 0.5, h)); q = mix(q, Cc, st(0.62, 0.68, h) * 0.8);
      let k = 1 + (n3(u * 128, v * 128) - 0.5) * grain; if (ripple) { const w = Math.sin(TAU * (v * 14 + n1(u * scale, v * scale) * 1.6)); k += w * ripple * (0.4 + 0.6 * st(0.3, 0.7, h)); } return [q[0] * k, q[1] * k, q[2] * k];
    });
    if (fleck) { const g = out[1], u = size / 100; for (let i = 0; i < fleck; i++) { const x = r() * size, y = r() * size, s = (0.12 + r() * 0.2) * u, dark = i % 3; tile(g, size, g => { g.fillStyle = css(mix(A, dark ? [10, 8, 30] : [255, 255, 255], 0.28), 0.6); g.beginPath(); g.ellipse(x, y, s * 1.5, s, x, 0, TAU); g.fill(); }); } }
    return finish(out);
  },
  // Broken plates with gaps between them; the gaps can glow.
  plates(size, { a, b, gap, n = 9, width = 0.09, glow = 0, bevel = 0.14, wild = 0.85, seed = 2, warp = 0.25 }) {
    const r = seeded(seed), f = cells(n, r, wild), n1 = noise(12, r), n2 = noise(64, r), A = rgb(a), B = rgb(b), G = rgb(gap);
    return finish(pixels(size, (u, v, lit) => {
      const w = n1(u * 12, v * 12), w2 = n1(v * 12 + 5, u * 12 + 3), q = f(u * n + (w - 0.5) * warp * 2, v * n + (w2 - 0.5) * warp * 2), e = q[1] - width * (0.5 + w);
      let c = mix(A, B, q[2]); const k = (0.95 + 0.1 * n2(u * 64, v * 64)) * (0.8 + 0.2 * st(0, bevel, e)) + 0.12 * st(bevel * 0.4, bevel * 0.7, e) * (1 - st(bevel * 0.7, bevel * 1.1, e));
      if (glow) { lit[0] = (1 - st(-0.01, 0.015, e)) * glow; lit[1] = w; } return mix(G, [c[0] * k, c[1] * k, c[2] * k], st(-0.015, 0.02, e));
    }));
  },
  // Square paving. cut picks which tiles are split into four; vein draws marble veins.
  tiles(size, { a, b, gap, n = 8, width = 0.05, vein = 0, veinColor = '#8899bb', bevel = 0.1, seed = 3, rough = 0.5, mossy = 0, moss = '#3f7a3a', split = 0.25, check = false }) {
    const r = seeded(seed), n1 = noise(10, r), n2 = noise(24, r), n3 = noise(48, r), A = rgb(a), B = rgb(b), G = rgb(gap), V = rgb(veinColor), M = rgb(moss), id = Float32Array.from({ length: n * n }, () => r()), cut = Array.from({ length: n * n }, () => r() < split);
    return finish(pixels(size, (u, v) => {
      let x = u * n, y = v * n; const w = (n2(u * 24, v * 24) - 0.5) * 0.12 * rough, i = Math.floor(x) + Math.floor(y) * n, sub = cut[i]; let fx = x % 1, fy = y % 1, h = check ? (Math.floor(x) + Math.floor(y)) % 2 : id[i], s = 1; if (sub) { h = check ? h : (h * 7 + (fx > 0.5 ? 0.3 : 0) + (fy > 0.5 ? 0.55 : 0)) % 1; fx = fx * 2 % 1; fy = fy * 2 % 1; s = 0.5; }
      const e = (Math.min(fx, 1 - fx, fy, 1 - fy) * s + w) - width * 0.5; let c = mix(A, B, h), k = 0.97 + 0.06 * n3(u * 48, v * 48);
      if (vein) { const q = Math.abs(n1(u * 10 + h * 4, v * 10) + 0.4 * n2(u * 24, v * 24 + h * 9) - 0.7); c = mix(c, V, (1 - st(0, 0.035, q)) * vein); }
      k *= (0.86 + 0.14 * st(0, bevel, e)); k += 0.08 * st(0.01, 0.03, e) * (1 - st(0.03, 0.07, e)); c = [c[0] * k, c[1] * k, c[2] * k]; let q = mix(G, c, st(-0.01, 0.012, e));
      if (mossy) { const m = n1(u * 10, v * 10) * 0.6 + n2(u * 24, v * 24) * 0.4; q = mix(q, [M[0] * (0.8 + n3(u * 48, v * 48) * 0.4), M[1] * (0.8 + n3(u * 48, v * 48) * 0.4), M[2]], st(0.56 - (1 - st(0, 0.1, e)) * 0.1, 0.62, m) * mossy); } return q;
    }));
  },
  // Riveted sheets of metal.
  metal(size, { a, b, gap, rivet, n = 6, seed = 4 }) {
    const out = BASE.tiles._raw(size, { a, b, gap, n, seed }), g = out[1], u = size / n / 10; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [i, j] of [[1, 1], [9, 1], [1, 9], [9, 9], [5, 1], [5, 9]]) { const X = (x + i / 10) * size / n, Y = (y + j / 10) * size / n; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(X + u * 0.1, Y + u * 0.12, u * 0.34, 0, TAU); g.fill(); g.fillStyle = rivet; g.beginPath(); g.arc(X, Y, u * 0.28, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(X - u * 0.08, Y - u * 0.08, u * 0.1, 0, TAU); g.fill(); }
    return finish(out);
  },
  // Open space underfoot: soft clouds, small stars and thin constellation lines that glow.
  space(size, { a, b, c, d, seed = 5, line = true }) {
    const r = seeded(seed), n1 = noise(5, r), n2 = noise(16, r), A = rgb(a), B = rgb(b), Cc = rgb(c), D = rgb(d);
    const out = pixels(size, (u, v) => { const h = n1(u * 5, v * 5) * 0.65 + n2(u * 16, v * 16) * 0.35, k = n1(v * 5 + 2, u * 5 + 1) * 0.6 + n2(v * 16, u * 16) * 0.4; let q = mix(A, B, st(0.4, 0.6, h)); q = mix(q, Cc, st(0.55, 0.78, k) * 0.7); return mix(q, D, st(0.66, 0.82, h) * 0.55); });
    const g = out[1], l = out[3], u = size / 100, S = Array.from({ length: 46 }, () => [r() * size, r() * size, 0.25 + r() * 0.35]);
    if (line) for (const [k, w] of [[g, 0.16], [l, 0.14]]) tile(k, size, k => { k.strokeStyle = k === l ? 'rgb(90,150,0)' : 'rgba(190,200,255,.35)'; k.lineWidth = u * w; k.beginPath(); S.forEach((p, i) => { const q = S.map((o, j) => [Math.hypot(o[0] - p[0], o[1] - p[1]), j]).filter(x => x[1] > i).sort((x, y) => x[0] - y[0])[0]; if (q && q[0] < size * 0.16) { k.moveTo(p[0], p[1]); k.lineTo(S[q[1]][0], S[q[1]][1]); } }); k.stroke(); });
    for (const p of S) for (const k of [g, l]) tile(k, size, k => { k.fillStyle = k === l ? `rgb(${Math.floor(p[0] * 7 % 255)},150,0)` : '#cfd6ff'; k.beginPath(); for (let i = 0; i < 8; i++) { const R = u * p[2] * (i % 2 ? 0.35 : 1.3), a = i * TAU / 8; k[i ? 'lineTo' : 'moveTo'](p[0] + Math.cos(a) * R, p[1] + Math.sin(a) * R); } k.fill(); });
    return finish(out);
  },
};
BASE.tiles._raw = (size, { a, b, gap, n, seed }) => { const r = seeded(seed), n2 = noise(48, r), n1 = noise(8, r), A = rgb(a), B = rgb(b), G = rgb(gap), id = Float32Array.from({ length: n * n }, () => r()); return pixels(size, (u, v) => { const x = u * n, y = v * n, fx = x % 1, fy = y % 1, h = id[Math.floor(x) + Math.floor(y) * n], e = Math.min(fx, 1 - fx, fy, 1 - fy); const c = mix(A, B, h * 0.7 + n1(u * 8, v * 8) * 0.3), k = (0.95 + 0.05 * n2(u * 48, v * 4)) * (0.88 + 0.12 * st(0.01, 0.05, e)) + 0.1 * st(0.02, 0.035, e) * (1 - st(0.035, 0.055, e)); return mix(G, [c[0] * k, c[1] * k, c[2] * k], st(0.008, 0.018, e)); }); };

// --- Details -----------------------------------------------------------------------------------
// Four or so drawings per world on a 2 x 2 atlas. (g: colour, l: glow). Drawn in a circle of radius 1 around the origin.
const poly = (g, n, f) => { g.beginPath(); for (let i = 0; i < n; i++) { const [r, a] = f(i); g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); };
const wob = (g, rand, R = 0.9, k = 0.12, n = 14) => { const p = Array.from({ length: n }, (_, i) => { const r = R * (1 - k + rand() * k * 2 * 0.5), a = i / n * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }); g.beginPath(); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = p[(i + n - 1) % n]; if (!i) g.moveTo((a[0] + c[0]) / 2, (a[1] + c[1]) / 2); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath(); };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const stroke = (g, pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); };
const ring = (g, r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
const fade = (g, c, r0 = 0.3, r1 = 0.98) => { const q = g.createRadialGradient(0, 0, r0, 0, 0, r1); q.addColorStop(0, c); q.addColorStop(1, css(rgb(c.slice(0, 7)), 0)); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); };
export const pool = (rim, deep, light, glow = 0.8, lip = null) => (g, l, r) => {   // a puddle, lava pit or spring
  const s = Math.floor(r() * 1e6), go = (k, R) => wob(k, seeded(s), R, 0.16); go(g, 0.96); g.fillStyle = rim; g.fill(); if (lip) { go(g, 0.9); g.fillStyle = lip; g.fill(); } go(g, 0.84); g.fillStyle = deep; g.fill(); g.save(); go(g, 0.84); g.clip(); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 0.6; g.strokeStyle = light; g.globalAlpha = 0.55; g.lineWidth = 0.03 + r() * 0.03; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 0.1 + r() * 0.2, 0.05 + r() * 0.1, r() * 3, 0, 4.4); g.stroke(); } g.restore();
  if (glow) { l.save(); go(l, 0.86); l.globalAlpha = glow; l.fillStyle = light; l.fill(); l.clip(); l.globalAlpha = 1; for (let i = 0; i < 12; i++) { const a = r() * TAU, d = r() * 0.7; dot(l, Math.cos(a) * d, Math.sin(a) * d, 0.05 + r() * 0.16, deep); } l.restore(); }
};
const crater = (dark, light, floor) => (g, l, r) => { fade(g, light, 0.75, 0.99); wob(g, r, 0.8, 0.05, 20); g.fillStyle = light; g.fill(); wob(g, r, 0.72, 0.05, 20); g.fillStyle = dark; g.fill(); g.save(); g.clip(); dot(g, 0.12, 0.14, 0.62, floor); dot(g, -0.1 + r() * 0.3, 0.2, 0.09, dark); dot(g, 0.3, -0.05 + r() * 0.2, 0.06, dark); g.restore(); };
const gearHole = (dark, tooth, hub) => (g, l, r) => { dot(g, 0, 0, 0.96, hub); dot(g, 0, 0, 0.86, dark); const n = 12, a0 = r(); poly(g, n * 4, i => [i % 4 < 2 ? 0.76 : 0.62, a0 + i / (n * 4) * TAU]); g.fillStyle = tooth; g.fill(); for (let i = 0; i < 5; i++) { const a = a0 + i * TAU / 5; dot(g, Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.13, dark); } dot(g, 0, 0, 0.15, hub); ring(g, 0.91, 0.03, '#00000055'); for (let i = 0; i < 10; i++) dot(g, Math.cos(i * TAU / 10) * 0.91, Math.sin(i * TAU / 10) * 0.91, 0.03, tooth); };
const grille = (frame, dark, glow) => (g, l) => { g.fillStyle = frame; g.beginPath(); g.roundRect(-0.7, -0.5, 1.4, 1, 0.12); g.fill(); for (let i = 0; i < 6; i++) { g.fillStyle = dark; g.beginPath(); g.roundRect(-0.58 + i * 0.2, -0.38, 0.12, 0.76, 0.05); g.fill(); if (glow) { l.fillStyle = glow; l.beginPath(); l.roundRect(-0.58 + i * 0.2, -0.38, 0.12, 0.76, 0.05); l.fill(); } } };
const flora = (leaf, bloom, n = 9) => (g, l, r) => { for (let i = 0; i < n * 3; i++) { const a = r() * TAU, d = 0.2 + r() * 0.6; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(r() * TAU); g.fillStyle = leaf[i % leaf.length]; for (const s of [-0.5, 0, 0.5]) { g.save(); g.rotate(s); g.beginPath(); g.moveTo(-0.03, 0); g.quadraticCurveTo(-0.02, -0.12, 0.02, -0.2 - r() * 0.06); g.quadraticCurveTo(0.05, -0.1, 0.03, 0); g.fill(); g.restore(); } g.restore(); } if (bloom) for (let i = 0; i < n; i++) { const a = r() * TAU, d = r() * 0.75, x = Math.cos(a) * d, y = Math.sin(a) * d, s = 0.03 + r() * 0.02; for (let k = 0; k < 5; k++) dot(g, x + Math.cos(k * TAU / 5) * s, y + Math.sin(k * TAU / 5) * s, s * 0.75, bloom[i % bloom.length]); dot(g, x, y, s * 0.5, '#fff0b0'); } };
const cracks = (c, light) => (g, l, r) => { for (let i = 0; i < 5; i++) { let a = i * TAU / 5 + r(), x = 0, y = 0; const p = [[0, 0]]; for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 0.15; y += Math.sin(a) * 0.15; p.push([x, y]); } stroke(g, p.map(q => [q[0] + 0.02, q[1] + 0.024]), 0.022, light); p.forEach((q, k) => k && stroke(g, [p[k - 1], q], 0.062 * (1 - k / 7.5), c)); } };
const rune = (stone, line, glow) => (g, l, r) => { wob(g, r, 0.9, 0.05); g.fillStyle = shade(stone, -0.35); g.fill(); dot(g, -0.02, -0.03, 0.82, stone); const k = 3 + Math.floor(r() * 4), a0 = r() * 3; for (const [q, c, w] of [[g, line, 0.05], [l, glow, 0.045]]) { ring(q, 0.7, w, c); ring(q, 0.3, w, c); q.strokeStyle = c; q.lineWidth = w; poly(q, k * 2, i => [i % 2 ? 0.3 : 0.7, a0 + i * TAU / k / 2]); q.stroke(); for (let i = 0; i < k; i++) dot(q, Math.cos(a0 + (i + 0.5) * TAU / k) * 0.52, Math.sin(a0 + (i + 0.5) * TAU / k) * 0.52, 0.05, c); } };
const mosaic = (a, b, c, edge) => g => { g.fillStyle = edge; dot(g, 0, 0, 0.95, edge); for (const [r0, n, w] of [[0.84, 34, 0.12], [0.68, 28, 0.12], [0.52, 20, 0.12], [0.36, 14, 0.12]]) for (let i = 0; i < n; i++) { const t = i * TAU / n; g.save(); g.rotate(t); g.translate(r0, 0); g.fillStyle = [a, b, c][(i >> 1) % 3]; g.fillRect(-w / 2, -r0 * 2.6 / n, w, r0 * 5.2 / n); g.restore(); } for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); g.fillStyle = i % 2 ? a : c; g.beginPath(); g.moveTo(0, 0); g.lineTo(0.26, -0.08); g.lineTo(0.3, 0); g.lineTo(0.26, 0.08); g.fill(); g.restore(); } };
const drift = (c, dark) => (g, l, r) => { const s = Math.floor(r() * 1e6), hi = css(mix(rgb(c), [255, 255, 255], 0.35)), go = (x, y, q, fill) => { g.save(); g.translate(x, y); g.scale(q, q * 0.72); wob(g, seeded(s), 1, 0.3, 11); g.restore(); g.fillStyle = fill; g.fill(); }; go(0.05, 0.09, 0.88, dark); go(0, 0, 0.88, c); go(-0.12, -0.12, 0.5, hi); go(0.62, 0.62, 0.24, dark); go(0.6, 0.58, 0.24, c); };
const swirl = (c, d) => (g, l, r) => { dot(g, 0, 0, 0.93, d); g.save(); g.beginPath(); g.arc(0, 0, 0.86, 0, TAU); g.clip(); for (let i = 0; i < 5; i++) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); for (let k = 0; k <= 12; k++) { const t = k / 12, a = i * TAU / 5 + t * 1.5; g.lineTo(Math.cos(a) * t * 0.9, Math.sin(a) * t * 0.9); } for (let k = 12; k >= 0; k--) { const t = k / 12, a = i * TAU / 5 + 0.62 + t * 1.5; g.lineTo(Math.cos(a) * t * 0.9, Math.sin(a) * t * 0.9); } g.fill(); } g.restore(); };
const wood = (a, b, nail) => (g, l, r) => { for (let i = 0; i < 5; i++) { const x = -0.25 * r(), w = 1.4 - r() * 0.2; g.fillStyle = shade(b, -0.4); g.beginPath(); g.roundRect(-0.8 + x + 0.02, -0.7 + i * 0.29, w, 0.26, 0.03); g.fill(); g.fillStyle = i % 2 ? a : b; g.beginPath(); g.roundRect(-0.8 + x, -0.72 + i * 0.29, w, 0.25, 0.03); g.fill(); stroke(g, [[-0.6, -0.6 + i * 0.29], [0.3, -0.58 + i * 0.29]], 0.012, shade(b, -0.25)); dot(g, -0.72 + x, -0.6 + i * 0.29, 0.02, nail); dot(g, w - 0.88 + x, -0.6 + i * 0.29, 0.02, nail); } };
const hazard = (a, b) => (g, l, r) => { g.save(); wob(g, r, 0.88, 0.1); g.clip(); g.fillStyle = a; g.fillRect(-1, -1, 2, 2); g.fillStyle = b; for (let i = -6; i < 7; i++) { g.beginPath(); g.moveTo(i * 0.4, -1); g.lineTo(i * 0.4 + 0.2, -1); g.lineTo(i * 0.4 - 0.8, 1); g.lineTo(i * 0.4 - 1, 1); g.fill(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) dot(g, (r() - 0.5) * 1.8, (r() - 0.5) * 1.8, 0.03 + r() * 0.09, '#000'); g.restore(); };
const spots = (c, d) => (g, l, r) => { for (let i = 0; i < 9; i++) { const a = r() * TAU, q = r() * 0.68, s = 0.08 + r() * 0.15, x = Math.cos(a) * q, y = Math.sin(a) * q; dot(g, x + 0.015, y + 0.02, s, d); dot(g, x, y, s * 0.9, c); } };
const vortex = (a, b, c) => (g, l, r) => { fade(g, a, 0.1, 0.95); for (let i = 0; i < 3; i++) for (let k = 0; k < 40; k++) { const t = k / 40, q = i * TAU / 3 + t * 4.2; dot(g, Math.cos(q) * t * 0.85, Math.sin(q) * t * 0.85, 0.09 * (1 - t) + 0.02, css(rgb(i % 2 ? b : c), 0.5 * (1 - t * 0.6))); dot(l, Math.cos(q) * t * 0.85, Math.sin(q) * t * 0.85, 0.06 * (1 - t) + 0.01, css(rgb(b), 0.35 * (1 - t))); } dot(l, 0, 0, 0.09, c); dot(g, 0, 0, 0.12, c); };
export const DETAIL = { pool, crater, gearHole, grille, flora, cracks, rune, mosaic, drift, swirl, wood, hazard, spots, vortex };
export function atlas(size, list, seed = 11) {
  const [c, g] = canvas(size), [c2, l] = canvas(size), r = seeded(seed), h = size / 2; l.fillStyle = '#000'; l.fillRect(0, 0, size, size);
  for (let i = 0; i < 4; i++) { for (const k of [g, l]) { k.save(); k.beginPath(); k.rect((i % 2) * h, (i >> 1) * h, h, h); k.clip(); k.translate((i % 2 + 0.5) * h, ((i >> 1) + 0.5) * h); k.scale(h * 0.48, h * 0.48); } list[i % list.length](g, l, r); g.restore(); l.restore(); }
  const m = texture(c, true, false), q = texture(c2, true, false); m.premultiplyAlpha = true; m.needsUpdate = true; return { map: m, lit: q };
}
