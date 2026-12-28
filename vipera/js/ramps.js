// The way up in every world: a circuit board, a conveyor, a sloped boulder, a fallen log... All fill the same footprint
// (2hx long, 2hy wide, rising along +x from the ground to h), because that is what the rules let a snake climb.
// Each builder returns the colour of light it casts on the ground, if any.
import * as T from 'three';
import { box, lerp, blend, flat, rock, crystal, cog, toadstool, slab as smooth, lathe, col, seeded } from './shapes.js';
// A ramp is made of hundreds of small parts, so each one is kept simple.
const ball = new T.SphereGeometry(1, 9, 6), cyl = new T.CylinderGeometry(1, 1, 1, 9), cone = new T.ConeGeometry(1, 1, 6), slab = (w, h, d, r, b) => smooth(w, h, d, r, b, 1, 1);
const up = (o, x) => o.h * (x + o.hx) / (2 * o.hx), slope = o => Math.atan2(o.h, 2 * o.hx), len = o => Math.hypot(2 * o.hx, o.h);
const across = [Math.PI / 2, 0, 0], end = [0, 0, Math.PI / 2];

// Chevrons whose tips point uphill, lit one after another from bottom to top.
function arrows(k, o, color, { lift = 0.1, n = 4, wide = 1, from = -5, to = 4.9 } = {}) {
  for (let i = 0; i < n; i++) { const x = lerp(from, to, i / (n - 1)); k.add(CHEVRON, color, { at: [x, up(o, x) + lift, 0], rot: [0, 0, slope(o)], size: [1, 1, wide], glow: 1.05 + i * 0.22 }); }
}
const CHEVRON = (() => { const s = new T.Shape(); [[1, 0], [-0.85, 1.95], [-1.75, 1.95], [-0.05, 0], [-1.75, -1.95], [-0.85, -1.95]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); const g = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.04, bevelSegments: 1 }); g.rotateX(-Math.PI / 2); return g; })();
const onSlope = (k, o, geo, color, x, z, dy, more = {}) => k.add(geo, color, { at: [x, up(o, x) + dy, z], rot: [0, more.turn || 0, slope(o), 'ZYX'], ...more });
function wedge(k, o, color, { half = o.hy, drop = 0, z = 0, from = -o.hx, to = o.hx, ...more } = {}) {
  const s = new T.Shape(); s.moveTo(from, -0.7); s.lineTo(to, -0.7); s.lineTo(to, up(o, to) - drop); s.lineTo(from, up(o, from) - drop); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: 2 * half, bevelEnabled: false }); g.translate(0, 0, z - half); k.add(g, color, more);
}
// A solid body drawn as slices: ring(x, i) outlines each slice as [z, y] points from the left foot over the top to the right.
// color(p, n, j) colours each face from its middle, the way it faces, and its place around the outline.
function loft(k, o, n, ring, color, { gloss = 0.1, glow = 0, shade = 0, bulge = 0.2, capColor = null } = {}) {
  const xs = Array.from({ length: n }, (_, i) => lerp(-o.hx, o.hx, i / (n - 1))), R = xs.map(ring), m = R[0].length, pos = [], tag = [];
  const tri = (a, b, c, j) => { pos.push(...a, ...b, ...c); tag.push(j); }, P = (i, j) => [xs[i] + (R[i][j][2] || 0), R[i][j][1], R[i][j][0]];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { tri(P(i, j), P(i, j + 1), P(i + 1, j), j); tri(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), j); }
  for (const f of [[1, 0.72, 0], [0.72, 0.4, 0.6], [0.4, 0, 1]]) for (let j = 0; j < m; j++) {          // the tall end, in loops like tree rings
    const q = (j, s) => { j %= m; const [x, y, z] = P(n - 1, j); return [x + bulge * (1 - s * s), lerp(o.h * 0.42, y, s), z * s]; }, a = q(j, f[0]), b = q(j + 1, f[0]), c = q(j, f[1]), d = q(j + 1, f[1]); tri(a, b, c, 100 + f[2] * 10); if (f[1]) tri(b, d, c, 100 + f[2] * 10);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const N = g.attributes.normal; let v = -1, c = null;
  k.add(g, '#ffffff', { gloss, glow, shade, paint: () => { if (++v % 3 === 0) { const t = v / 3, i = t * 9, mid = [0, 1, 2].map(a => (pos[i + a] + pos[i + 3 + a] + pos[i + 6 + a]) / 3), nn = [N.getX(v), N.getY(v), N.getZ(v)], j = tag[t]; c = col(j >= 100 && capColor ? capColor((j - 100) / 10, mid) : color(mid, nn, j)); } return c; } });
}
// A sloping crag with level layers in its sides, like cut rock or earth. The top stays smooth enough to ride.
function crag(k, o, layers, top, { seed = 1, ledge = 0.22, rough = 0.16, step = 0.75, gloss = 0.08, n = 13, tops = 6, wobble = 0.07, top2 = top, shade = 0.3, glow = 0, bulge = 0.25 } = {}) {
  const r = seeded(seed), levels = Math.ceil((o.h + 0.7) / step), jag = Array.from({ length: n }, () => Array.from({ length: levels * 2 + tops + 1 }, () => r() * 2 - 1));
  loft(k, o, n, (x, i) => {
    const T0 = up(o, x), side = s => Array.from({ length: levels }, (_, l) => { const y = Math.min(-0.7 + l * step, T0 - 0.12), q = jag[i][s > 0 ? l : levels + l]; return [s * (o.hy - (l % 2 ? ledge : 0) - Math.abs(q) * rough), y, i && i < n - 1 ? q * 0.25 : 0]; });
    const over = Array.from({ length: tops + 1 }, (_, t) => { const e = t === 0 || t === tops; return [lerp(-o.hy + 0.28, o.hy - 0.28, t / tops), T0 - (e ? 0.05 : 0) + (e ? 0 : jag[i][levels * 2 + t] * wobble)]; });
    return [...side(-1), ...over, ...side(1).reverse()];
  }, (p, q, j) => q[1] > 0.7 ? (Math.sin(p[0] * 7.1 + p[2] * 5.3 + seed) > 0.35 ? top2 : top) : layers[Math.max(0, Math.floor((p[1] + 0.7) / step)) % layers.length], { gloss, shade, glow, bulge });
}
const lumps = (k, o, colors, seed, { n = 9, size = 0.4, flatY = 0.6, z = o.hy - 0.3, dy = -0.05, gloss = 0.15, from = -o.hx + 0.6 } = {}) => { const r = seeded(seed); for (let i = 0; i < n; i++) for (const s of [1, -1]) { const x = lerp(from, o.hx - 0.4, (i + r() * 0.6) / n), q = size * (0.7 + r() * 0.7); k.add(ball, colors[(i + (s > 0 ? 1 : 0)) % colors.length], { at: [x, up(o, x) + dy, s * z], size: [q * 1.3, q * flatY, q], rot: [0, r() * 3, slope(o)], gloss }); } };

const W = {};
// 1 Circuit Board: a daughterboard standing on its header pins, gold fingers at the bottom, a socket at the top.
W[1] = (k, o) => {
  const { hx, hy, h } = o, L = len(o), BD = '#c8344a', SILK = '#ffe9d8', GOLD = '#f0bd4c', INK = '#1d2436';
  wedge(k, o, INK, { half: hy - 0.55, drop: 0.3, gloss: 0.3 });
  onSlope(k, o, slab(L, 0.36, 2 * hy, 0.25, 0.05), BD, 0, 0, -0.34, { gloss: 0.7 }); onSlope(k, o, box, '#ffcf9a', 0, 0, -0.2, { size: [L + 0.02, 0.07, 2 * hy + 0.02] });
  for (const s of [1, -1]) {
    for (let i = 0; i < 13; i++) { const x = lerp(-hx + 1.7, hx - 0.5, i / 12), y = up(o, x); k.add(box, GOLD, { at: [x, y / 2 - 0.2, s * (hy - 0.32)], size: [0.3, y + 0.2, 0.3], gloss: 1, shade: 0.5 }); }
    wedge(k, o, INK, { half: 0.3, z: s * (hy - 0.32), drop: 0, from: -hx + 1.3, to: hx, size: [1, 0.22, 1], gloss: 0.3 });      // the pins' plastic strip
    onSlope(k, o, box, '#ff7a86', 0.4, s * (hy - 0.95), 0.05, { size: [L * 0.8, 0.03, 0.1] }); onSlope(k, o, box, '#ff7a86', 0.9, s * (hy - 1.2), 0.05, { size: [L * 0.62, 0.03, 0.1] });
    for (const x of [-hx + 2.2, hx - 0.7]) { onSlope(k, o, new T.TorusGeometry(0.34, 0.11, 5, 14), GOLD, x, s * (hy - 0.5), 0.05, { rot: [Math.PI / 2, 0, slope(o), 'ZYX'], gloss: 1 }); onSlope(k, o, new T.CylinderGeometry(0.26, 0.26, 0.05, 14), INK, x, s * (hy - 0.5), 0.05); }
    for (let i = 0; i < 5; i++) { const x = -3.6 + i * 2.1; onSlope(k, o, slab(0.8, 0.26, 0.42, 0.05, 0.04), i % 2 ? '#2a3350' : '#d9b48a', x, s * (hy - 0.42), 0.02, { gloss: 0.6 }); for (const e of [1, -1]) onSlope(k, o, slab(0.16, 0.28, 0.44, 0.03, 0.03), '#e6edf4', x + e * 0.38, s * (hy - 0.42), 0.02 + e * 0.107, { gloss: 1 }); }
  }
  for (let i = 0; i < 9; i++) onSlope(k, o, slab(1.35, 0.06, 0.46, 0.08, 0.02), GOLD, -hx + 0.78, lerp(-hy + 0.75, hy - 0.75, i / 8), 0.02, { gloss: 1 });
  k.add(slab(0.7, h - 0.35, 2 * hy, 0.08, 0.06), INK, { at: [hx - 0.3, 0, 0], gloss: 0.4 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) k.add(slab(0.1, 0.5, 0.42, 0.04, 0.03), GOLD, { at: [hx + 0.08, 0.55 + r * 1.05, lerp(-hy + 0.6, hy - 0.6, i / 8)], gloss: 1 });
  arrows(k, o, SILK, { from: -4, lift: 0.04 }); return '#6a1420';
};
// 2 Clockwork Steampunk: a riveted conveyor, its cogs still turning.
const wheels = new Map(), wheel = (r, n) => { const id = r + ',' + n; if (!wheels.has(id)) { const g = cog(r, 0.26, n).clone(); g.rotateX(Math.PI / 2); g.translate(0, 0, -0.13); wheels.set(id, g); } return wheels.get(id); };
W[2] = (k, o) => {
  const { hx, hy, h } = o, L = len(o), BR = '#e2ab45', CU = '#cd7440', IR = '#51475e', DK = '#2c2538', LE = '#6b4436';
  wedge(k, o, DK, { half: hy - 0.5, drop: 0.25 });
  for (let i = 0; i < 17; i++) { const x = lerp(-hx + 0.45, hx - 0.45, i / 16); onSlope(k, o, slab(0.8, 0.2, 2 * hy - 1.1, 0.06, 0.05), i % 2 ? LE : '#7d5240', x, 0, -0.14, { gloss: 0.2 }); onSlope(k, o, box, '#a9713c', x + 0.42, 0, -0.03, { size: [0.08, 0.08, 2 * hy - 1.1], gloss: 0.9 }); }
  for (const s of [1, -1]) {
    wedge(k, o, IR, { half: 0.24, z: s * (hy - 0.26), drop: -0.12, gloss: 0.6, shade: 0.3 }); onSlope(k, o, box, BR, 0, s * (hy - 0.26), 0.16, { size: [L, 0.14, 0.6], gloss: 1 });
    for (let i = 0; i < 12; i++) { const x = lerp(-hx + 0.6, hx - 0.4, i / 11); onSlope(k, o, ball, BR, x, s * (hy + 0.0), -0.16, { size: 0.1, gloss: 1 }); }
    k.spin.push([wheel(1.35, 14), BR, [5, 1.55, s * (hy + 0.1)], 0.9, 'z'], [wheel(0.95, 10), CU, [2.75, 1.15, s * (hy + 0.1)], -0.9 * 14 / 10, 'z'], [wheel(0.6, 8), BR, [1.25, 0.95, s * (hy + 0.1)], 0.9 * 14 / 8, 'z']);
    k.add(cyl, DK, { at: [5, 1.55, s * (hy + 0.2)], rot: across, size: [0.24, 0.2, 0.24], gloss: 0.8 });
  }
  k.add(new T.CylinderGeometry(0.42, 0.42, 2 * hy - 1.05, 20), CU, { at: [hx - 0.36, h - 0.36, 0], rot: across, gloss: 1 }); k.add(slab(0.3, h - 0.7, 2 * hy - 0.6, 0.05, 0.05), IR, { at: [hx - 0.16, 0, 0], gloss: 0.6, shade: 0.3 });
  for (const y of [0.7, 1.7, 2.7]) k.add(box, BR, { at: [hx + 0.03, y, 0], size: [0.1, 0.2, 2 * hy - 1], gloss: 1 }); for (const z of [-2, 0, 2]) k.add(box, '#ffb13d', { at: [hx + 0.03, 1.2, z], size: [0.08, 0.5, 1.1], glow: 0.9 });
  arrows(k, o, '#ffe08a', { lift: 0.06 }); return '#5a2c08';
};
// 3 Lunar Craters: a sloped moon boulder, pocked with small craters.
W[3] = (k, o, i) => {
  crag(k, o, ['#6f6a94', '#8a86ab', '#7b769f', '#9a96b9'], '#c9c6de', { seed: o.seed, top2: '#bdb9d5', rough: 0.3, step: 0.9, tops: 5, wobble: 0.1, bulge: 0.5 });
  for (const [x, z, r] of [[-3.4, 2.5, 0.62], [0.4, -2.75, 0.75], [3.3, 2.65, 0.8], [5.9, -2.5, 0.6], [-5.2, -2.6, 0.45], [1.3, 2.9, 0.4]]) { const q = i % 2 ? -z : z; onSlope(k, o, new T.TorusGeometry(r, r * 0.24, 5, 12), '#dedbee', x, q, 0.0, { rot: [Math.PI / 2, 0, slope(o), 'ZYX'] }); onSlope(k, o, new T.CylinderGeometry(r * 0.88, r * 0.88, 0.1, 12), '#77729a', x, q, 0.03); }
  rock(k, 1.1, 1.2, 0.8, '#8a86ab', o.seed + 3, { at: [3.6, 0, o.hy - 0.1], boxy: 0.1, cap: '#cfcde2' }); rock(k, 0.8, 0.9, 0.7, '#8a86ab', o.seed + 4, { at: [5.2, 0, -o.hy + 0.1], boxy: 0.1, cap: '#cfcde2' });
  arrows(k, o, '#ff8a3c', { lift: 0.14 }); return null;
};
// 4 Enchanted Forest: a grassy bank that breaks off in roots and earth.
W[4] = (k, o, i) => {
  const { hx, hy, h } = o, r = seeded(o.seed), MO = '#6cbf4e';
  crag(k, o, ['#5a3b34', '#6e4a3a', '#7d5641', '#66443a'], MO, { seed: o.seed, top2: '#5fae4a', step: 0.8, ledge: 0.1, rough: 0.22, wobble: 0.09 }); lumps(k, o, [MO, '#4f9a48', '#86cf5a'], o.seed, { n: 11, size: 0.52, z: hy - 0.22, dy: -0.12 });
  for (let j = 0; j < 22; j++) { const s = j % 2 ? 1 : -1, x = lerp(-hx + 0.8, hx - 0.4, r()), z = s * (hy - 0.15 - r() * 0.7); for (const a of [-0.35, 0, 0.35]) k.add(cone, a ? '#4f9a48' : '#a4dd62', { at: [x + a * 0.5, up(o, x) + 0.3, z], rot: [0, 0, -a], size: [0.09, 0.62, 0.09] }); }
  for (let j = 0; j < 8; j++) { const x = lerp(-hx + 1.4, hx - 0.8, j / 7), s = j % 2 ? 1 : -1, z = s * (hy - 0.5); for (let q = 0; q < 5; q++) k.add(ball, ['#fff3f8', '#ffb8dc', '#c9b4ff'][(i + j) % 3], { at: [x + Math.cos(q * 1.257) * 0.17, up(o, x) + 0.24, z + Math.sin(q * 1.257) * 0.17], size: [0.13, 0.05, 0.13] }); k.add(ball, '#ffd84a', { at: [x, up(o, x) + 0.27, z], size: 0.09 }); }
  for (let j = 0; j < 9; j++) { const z = lerp(-hy + 0.6, hy - 0.6, j / 8), y = h - 0.5 - r() * 0.8, l = 1 + r() * 1.2; k.add(new T.CylinderGeometry(0.11, 0.05, l, 6), '#a8784e', { at: [hx + 0.24, y - l / 2 + 0.3, z], rot: [(r() - 0.5) * 0.7, 0, 0.1] }); }
  for (const [x, z, s] of [[4.6, hy, 0.75], [2.4, -hy, 0.55], [hx, -1.8, 0.7]]) rock(k, s, s * 1.1, s, '#7d8a90', o.seed + x, { at: [x, 0, z], boxy: 0.1, cap: '#86cf5a' });
  arrows(k, o, '#fbffd0', { lift: 0.16 }); return null;
};
// 5 Marble Bathhouse: a broad flight of marble steps between two plinths.
W[5] = (k, o) => {
  const { hx, hy, h } = o, N = 13, w = 2 * hx / N, MA = '#f1ece6', M2 = '#d9d3dc', BL = '#3f6fc4', GO = '#e6b655';
  for (let i = 0; i < N; i++) { const x = -hx + (i + 0.5) * w, y = up(o, x); k.add(box, i % 2 ? '#e9e2e4' : MA, { at: [x, (y - 0.7) / 2, 0], size: [w, y + 0.7, 2 * hy - 1.2], gloss: 0.7 }); k.add(slab(w + 0.1, 0.13, 2 * hy - 1.2, 0.04, 0.04), '#fffaf2', { at: [x - 0.05, y - 0.05, 0], gloss: 0.9 }); k.add(box, BL, { at: [x - w / 2 - 0.02, y - 0.17, 0], size: [0.05, 0.16, 2 * hy - 1.3], gloss: 0.8 }); }
  for (const s of [1, -1]) {
    wedge(k, o, M2, { half: 0.34, z: s * (hy - 0.36), drop: -0.1, gloss: 0.6, shade: 0.25 }); onSlope(k, o, slab(len(o), 0.2, 0.86, 0.08, 0.06), MA, 0, s * (hy - 0.36), 0.1, { gloss: 0.9 }); onSlope(k, o, box, GO, 0.3, s * (hy + 0.0), -0.24, { size: [len(o) * 0.92, 0.1, 0.06], gloss: 1 });
    for (const [x, q] of [[-hx + 0.4, 0.34], [hx - 0.45, 0.42]]) { k.add(slab(0.84, up(o, x) + 0.55, 0.84, 0.08, 0.06), MA, { at: [x, 0, s * (hy - 0.4)], gloss: 0.8, shade: 0.2 }); k.add(ball, GO, { at: [x, up(o, x) + 0.5 + q * 0.8, s * (hy - 0.4)], size: q, gloss: 1 }); }
  }
  k.add(slab(0.4, h - 0.12, 2 * hy - 0.8, 0.05, 0.05), MA, { at: [hx - 0.18, 0, 0], gloss: 0.7, shade: 0.25 }); for (const z of [-2.05, 0, 2.05]) { k.add(box, BL, { at: [hx + 0.03, 1.35, z], size: [0.08, 1.9, 1.15], gloss: 0.8 }); k.add(new T.CylinderGeometry(0.575, 0.575, 0.08, 20), BL, { at: [hx + 0.03, 2.3, z], rot: end, gloss: 0.8 }); k.add(ball, GO, { at: [hx + 0.06, 1.7, z], size: [0.08, 0.3, 0.3], gloss: 1 }); }
  arrows(k, o, '#ffcf5a', { lift: 0.24 }); return null;
};
// 6 Desert Canyon: a slope of layered sandstone, cut off like a mesa.
W[6] = (k, o, i) => {
  crag(k, o, ['#8a3230', '#c4502f', '#e88a4a', '#ffd9a0', '#d96a3a', '#a83c30'], '#f0a868', { seed: o.seed, top2: '#e89a5a', step: 0.62, ledge: 0.34, rough: 0.2, wobble: 0.08, bulge: 0.3 });
  const s = i % 2 ? 1 : -1; for (const [x, z, h, r] of [[4.9, s * (o.hy - 0.15), 1.5, 0.34], [-2.6, -s * (o.hy - 0.2), 1, 0.27]]) { const y = x > 0 ? 0 : up(o, x) - 0.2; k.add(new T.CapsuleGeometry(r, h, 4, 9), '#4f9a58', { at: [x, y + h / 2 + 0.2, z + (x > 0 ? s * 0.45 : 0)], shade: x > 0 ? 0.3 : 0 }); k.add(ball, '#ff7a9a', { at: [x, y + h + 0.62, z + (x > 0 ? s * 0.45 : 0)], size: 0.16 }); }
  rock(k, 1, 0.9, 0.8, '#c4502f', o.seed + 5, { at: [6.2, 0, -s * o.hy], boxy: 0.2, cap: '#ffd9a0' }); rock(k, 0.7, 0.7, 0.6, '#e88a4a', o.seed + 6, { at: [2, 0, -s * o.hy], boxy: 0.2, cap: '#ffd9a0' });
  arrows(k, o, '#fff3c9', { lift: 0.14 }); return null;
};
// 7 Frozen Tundra: a tilted floe of blue ice with snow along its edges and icicles under the lip.
W[7] = (k, o) => {
  const { hx, hy, h } = o, r = seeded(o.seed); crag(k, o, ['#3f9ade', '#5fb4e8', '#8fd8f5', '#6fc4ee'], '#a9e2fa', { seed: o.seed, top2: '#98d8f6', step: 1.15, ledge: 0.16, rough: 0.34, tops: 4, n: 9, wobble: 0.05, gloss: 0.9, glow: 0.1, shade: 0.2, bulge: 0.35 });
  lumps(k, o, ['#ffffff', '#f2faff'], o.seed, { n: 10, size: 0.66, z: hy - 0.32, dy: 0, flatY: 0.5, gloss: 0.2 }); for (const s of [1, -1]) onSlope(k, o, slab(len(o) * 0.97, 0.22, 0.72, 0.2, 0.1), '#ffffff', 0, s * (hy - 0.36), -0.06, { gloss: 0.2 });
  for (let j = 0; j < 11; j++) { const l = 0.7 + r() * 1.3; k.add(cone, '#d5f5ff', { at: [hx + 0.3, h - 0.2 - l / 2, lerp(-hy + 0.4, hy - 0.4, j / 10)], rot: [Math.PI, 0, 0], size: [0.2, l, 0.24], gloss: 1, glow: 0.2 }); } k.add(slab(0.7, 0.3, 2 * hy - 0.3, 0.2, 0.12), '#ffffff', { at: [hx - 0.02, h - 0.24, 0], gloss: 0.2 });
  for (let j = 0; j < 3; j++) onSlope(k, o, box, '#e4faff', -3 + j * 3.6, (j - 1) * 1.1, 0.07, { size: [1.8, 0.02, 0.07], turn: 0.5 + j, glow: 0.2 });
  arrows(k, o, '#ff4f64', { lift: 0.12 }); return '#0c4a70';
};
// 8 Fungi Kingdom: a huge fallen log, bark worn off along the top, shelf mushrooms down its sides.
W[8] = (k, o, i) => {
  const { hx, hy, h } = o, r = seeded(o.seed), CAPS = [['#8e5cf0', '#d9c2ff'], ['#f2843c', '#ffe2b0'], ['#e8569c', '#ffd2e8'], ['#22b8b0', '#c4fff0']], j9 = Array.from({ length: 17 }, () => r() * 2 - 1);
  const half = [[1, -9, 0], [0.99, -2.3, 1], [1.0, -1.55, 0], [0.955, -0.95, 1], [0.88, -0.5, 0], [0.74, -0.2, 1], [0.5, -0.06, 0], [0.2, 0, 1]];
  loft(k, o, 12, (x, q) => { const t = up(o, x), side = (s, b) => half.map(([z, d, m], j) => [s * hy * (z - (m ? 0.022 : 0)) + s * j9[(j + b + q) % 17] * 0.05, Math.max(-0.7, t + d), 0]); return [...side(-1, 0), ...side(1, 5).reverse()]; },
    (p, n, j) => { const m = Math.min(j, 14 - j); return m >= 6 ? (j % 2 ? '#c99b6c' : '#bd8d5f') : m === 5 ? '#a5744f' : m === 4 ? '#6fc48a' : m % 2 ? '#6a4258' : '#7d5169'; },
    { shade: 0.35, bulge: 0.05, capColor: (t, p) => t < 0.05 ? '#7a5268' : t < 0.7 ? '#d9ab7c' : '#f0d2a8' });
  k.add(new T.TorusGeometry(1.75, 0.09, 5, 26), '#b98458', { at: [hx + 0.06, h * 0.42, 0], rot: [0, Math.PI / 2, 0], size: [1.25, 0.85, 1] }); k.add(new T.TorusGeometry(0.85, 0.08, 5, 22), '#c99668', { at: [hx + 0.09, h * 0.42, 0], rot: [0, Math.PI / 2, 0], size: [1.25, 0.85, 1] }); k.add(ball, '#8a5a3c', { at: [hx + 0.06, h * 0.42, 0], size: [0.06, 0.24, 0.32] });
  const shelf = lathe([[0, 0.02], [0.9, 0], [1, 0.08], [0.55, 0.3], [0, 0.38]], 16);
  for (let j = 0; j < 9; j++) { const s = j % 2 ? 1 : -1, x = lerp(-hx + 4.2, hx - 0.9, j / 8), c = CAPS[(i + (j >> 1)) % 4], t = up(o, x), q = 0.55 + r() * 0.35; k.add(shelf, c[0], { at: [x, t * (0.3 + 0.35 * r()), s * (hy - 0.05)], size: [q, q, q * 0.9], gloss: 0.7, paint: (a, y) => y > 0.2 ? col(c[1]) : null }); }
  for (const [x, s, q] of [[6.3, 1, 0.5], [5.4, 1, 0.34], [-4.6, -1, 0.36], [6.6, -1, 0.4]]) { const m = k.mark(), c = CAPS[(i + 1) % 4]; toadstool(k, q, q * 2.1, c[0], { ringed: c[1], at: [x, 0, s * (hy - 0.55)], seed: j9[2] * 9 }); k.raise(m, up(o, x) - 0.3); }
  k.add(new T.CylinderGeometry(0.3, 0.5, 1.5, 8), '#7d5169', { at: [1.6, 1.7, hy + 0.1], rot: [0.9, 0, -0.3], shade: 0.2 }); k.add(new T.CylinderGeometry(0.27, 0.27, 0.06, 8), '#f0d2a8', { at: [1.82, 2.18, hy + 0.71], rot: [0.9, 0, -0.3] });
  arrows(k, o, '#fff0b8', { lift: 0.12, wide: 0.92 }); return null;
};
// 9 Volcanic Forge: a stair of basalt columns, like the Giant's Causeway, with lava in the cracks.
W[9] = (k, o) => {
  const { hx, hy, h } = o, r = seeded(o.seed), s = 1.42, R0 = 0.86; wedge(k, o, '#ff7a1c', { drop: 0.42, half: hy - 0.3, to: hx - 0.25, glow: 0.95 });
  for (let b = 0; b < 6; b++) for (let a = 0; a < 12; a++) {
    const x = -hx + 0.5 + (a + (b % 2 ? 0.5 : 0)) * s * 0.9, z = lerp(-hy + 0.62, hy - 0.62, b / 5); if (x > hx - 0.4) continue; const g = flat(new T.CylinderGeometry(R0 * 0.93, R0, 1, 6)), p = g.attributes.position, lift = (r() - 0.6) * 0.2;
    for (let j = 0; j < p.count; j++) { const X = p.getX(j) * 0.94, Z = p.getZ(j) * 0.9, top = p.getY(j) > 0; p.setXYZ(j, x + X, top ? up(o, Math.min(hx, x + X)) + lift : -0.7, z + Z); } g.computeVertexNormals(); k.add(g, ['#5a5070', '#4a4258', '#665b7e'][(a * 2 + b) % 3], { gloss: 0.3, shade: 0.3 });
  }
  for (let j = 0; j < 5; j++) k.add(box, j % 2 ? '#ffd45a' : '#ff7a1c', { at: [hx - 0.05, 0.5 + j * 0.3, lerp(-hy + 0.9, hy - 0.9, (j * 3 % 5) / 4)], size: [0.5, 0.9 + (j % 3) * 0.7, 0.16], glow: 0.95 });
  arrows(k, o, '#ffe27a', { lift: 0.16 }); return '#7a2c04';
};
// 10 Candy Kingdom: a wedge of layer cake, icing running down its sides.
W[10] = (k, o, i) => {
  const { hx, hy, h } = o, r = seeded(o.seed), PK = '#ff8fb8', SP = ['#f6cf8a', '#fff1dc', '#e8a85a', '#ec4a62', '#f6cf8a', '#fff1dc', '#e8a85a'];
  crag(k, o, SP, PK, { seed: o.seed, top2: PK, step: 0.7, ledge: 0.08, rough: 0.03, wobble: 0, tops: 2, bulge: 0.04, gloss: 0.15 }); onSlope(k, o, slab(len(o) * 0.99, 0.3, 2 * hy + 0.12, 0.5, 0.14), PK, 0, 0, -0.27, { gloss: 0.9 });
  for (const s of [1, -1]) for (let j = 0; j < 13; j++) { const x = lerp(-hx + 1.2, hx - 0.4, j / 12), l = Math.min(up(o, x) * 0.62, 0.35 + r() * 0.95); k.add(new T.CapsuleGeometry(0.27, l, 3, 8), PK, { at: [x, up(o, x) - 0.2 - l / 2, s * (hy - 0.12)], gloss: 0.9 }); }
  for (let j = 0; j < 7; j++) { const l = 0.4 + r() * 1.1; k.add(new T.CapsuleGeometry(0.3, l, 3, 8), PK, { at: [hx - 0.1, h - 0.2 - l / 2, lerp(-hy + 0.4, hy - 0.4, j / 6)], gloss: 0.9 }); }
  for (let j = 0; j < 40; j++) { const x = lerp(-hx + 0.8, hx - 0.6, r()), z = (r() < 0.5 ? 1 : -1) * lerp(1.9, hy - 0.3, r()); onSlope(k, o, box, ['#7fdcc4', '#fff27a', '#b79af0', '#ffffff', '#ec4a62'][j % 5], x, z, 0.06, { size: [0.32, 0.08, 0.1], turn: r() * 3, gloss: 0.7 }); }
  for (const s of [1, -1]) { k.add(lathe([[0, 0], [0.5, 0], [0.44, 0.2], [0.24, 0.42], [0, 0.58]], 10), '#fff1dc', { at: [hx - 0.75, h - 0.28, s * (hy - 0.6)], gloss: 0.5 }); k.add(ball, '#ec2f4a', { at: [hx - 0.75, h + 0.38, s * (hy - 0.6)], size: 0.27, gloss: 1 }); }
  arrows(k, o, '#fffbea', { lift: 0.08 }); return null;
};
// 11 Jungle Temple Ruins: a toppled stone tablet, cracked in three, glyphs still alight, resting on rubble.
W[11] = (k, o, i) => {
  const { hx, hy, h } = o, r = seeded(o.seed), S1 = '#b7a883', S2 = '#978a70', MO = '#4f9a48', TL = '#2ec7a0', L = len(o);
  wedge(k, o, '#5f5748', { half: hy - 0.45, drop: 0.7, to: hx - 0.2 }); for (let j = 0; j < 12; j++) { const s = j % 2 ? 1 : -1, x = lerp(-hx + 3.2, hx - 0.7, j / 11), H = Math.max(0.3, up(o, x) - 0.75); k.add(slab(1.3, H, 1.1, 0.1, 0.1), j % 3 ? S2 : '#85795f', { at: [x, -0.1, s * (hy - 0.62)], rot: [0, (r() - 0.5) * 0.3, 0], shade: 0.4 }); }
  for (const [a, b, z, t] of [[-0.5, -0.14, 0, 0], [-0.13, 0.2, 0.1, 0.02], [0.21, 0.5, -0.06, -0.015]]) { const x = (a + b) * hx, w = (b - a) * L, q = m => ({ rot: [0, t, slope(o), 'ZYX'], gloss: 0.15, ...m }); onSlope(k, o, slab(w, 0.8, 2 * hy - 0.12, 0.14, 0.12), S1, x, z, -0.79, q({})); for (const s of [1, -1]) { onSlope(k, o, slab(w - 0.1, 0.18, 0.4, 0.06, 0.05), S2, x, z + s * (hy - 0.3), -0.02, q({})); const n = Math.round(w / 1.25); for (let j = 0; j < n; j++) { const X = x + (j + 0.5 - n / 2) * 1.2, Z = z + s * (hy - 1), T1 = j % 3; onSlope(k, o, slab(0.62, 0.06, 0.62, 0.08, 0.02), TL, X, Z, 0, q({ glow: 0.5 })); onSlope(k, o, slab(T1 ? 0.2 : 0.42, 0.08, T1 > 1 ? 0.42 : 0.2, 0.03, 0.02), S1, X, Z, 0.0, q({})); } } }
  for (const y of [0, 1.15, 2.3]) for (let j = 0; j < 4; j++) k.add(slab(0.9, 1.1, 2 * hy / 4 - 0.1, 0.1, 0.1), (j + y > 2) ? S2 : '#a5987a', { at: [hx - 0.35 + (r() - 0.5) * 0.2, y, lerp(-hy, hy, (j + 0.5) / 4)], shade: y ? 0 : 0.35 });
  lumps(k, o, [MO, '#2f7a4c', '#7ab84e'], o.seed, { n: 7, size: 0.5, z: hy - 0.05, dy: -0.1, flatY: 0.45 }); for (let j = 0; j < 16; j++) k.add(ball, [MO, '#7ab84e', '#2f7a4c'][j % 3], { at: [hx + 0.14, h - 0.3 - (j % 4) * 0.45, lerp(-hy + 0.4, hy - 0.4, Math.floor(j / 4) / 3) + (r() - 0.5) * 0.5], size: [0.12, 0.28, 0.32], rot: [r(), 0, 0] });
  arrows(k, o, '#ffd85a', { lift: 0.08, wide: 0.85 }); return '#0a4a3a';
};
// 12 Crystal Caverns: one giant crystal lying on its side, flat face up.
W[12] = (k, o, i) => {
  const { hx, hy, h } = o, r = seeded(o.seed), [A, B, D] = [['#8a4fe8', '#d9b8ff', '#48d8ff'], ['#1f9ad8', '#b0f0ff', '#b06bff'], ['#d84ab0', '#ffc4ee', '#8a6bff']][i % 3];
  loft(k, o, 5, (x, q) => { const t = up(o, x), m = Math.max(-0.5, t * 0.5 - 0.3); return [[-hy * 0.82, -0.7], [-hy, m], [-hy * 0.76, t - 0.02], [-hy * 0.25, t], [hy * 0.25, t], [hy * 0.76, t - 0.02], [hy, m], [hy * 0.82, -0.7]]; },
    (p, n, j) => { const f = (p[0] + hx) / (2 * hx), t = [0.1, 0.5, 0.78, 0.7, 0.78, 0.38, 0][Math.min(6, j)]; return j >= 100 ? blend(A, B, 0.2 + ((p[2] > 0) ^ (p[1] > h * 0.42) ? 0.35 : 0)) : blend(A, B, t * (0.72 + 0.28 * f)); }, { gloss: 1, glow: (x, y) => 0.12 + 0.05 * y, bulge: 0.55 });
  for (const s of [1, -1]) onSlope(k, o, box, '#ffffff', 0, s * hy * 0.76, 0.0, { size: [len(o) * 0.99, 0.06, 0.09], glow: 0.7 });
  for (let j = 0; j < 14; j++) { const s = j % 2 ? 1 : -1, x = lerp(-hx + 1, hx - 0.2, j / 13), q = 0.6 + r() * Math.max(0.4, up(o, x) * 0.42); crystal(k, 0.2 + r() * 0.12, q, [B, D, A][j % 3], { at: [x, 0, s * (hy + 0.05)], rot: [s * 0.4, 0, (r() - 0.5) * 0.6], glow: 0.5 }); } for (let j = 0; j < 7; j++) crystal(k, 0.26, 1 + r(), [D, B][j % 2], { at: [hx + 0.25, 0, lerp(-hy + 0.5, hy - 0.5, j / 6)], rot: [(r() - 0.5) * 0.4, 0, -0.35], glow: 0.55 });
  arrows(k, o, '#fff6c4', { lift: 0.08, wide: 0.95 }); return ['#3c1470', '#0c4a68', '#5c1450'][i % 3];
};
// 13 Pirate Treasure Cove: the stern of a wrecked ship, deck still good to climb.
W[13] = (k, o) => {
  const { hx, hy, h } = o, L = len(o), WD = '#a86a40', W2 = '#8a5236', DK = '#5a3428', GO = '#ffc93c', RO = '#e8cf9a', RD = '#cc3f3a', y0 = [-9, -2.9, -2.2, -1.5, -0.85, -0.25];
  loft(k, o, 10, x => { const t = up(o, x), side = s => y0.map((d, j) => { const y = Math.max(-0.7, t + d); return [s * lerp(hy - 0.95, hy, Math.min(1, Math.max(0, (y + 0.7) / 3.6)) ** 0.6), y]; }); return [...side(-1), [-hy + 0.1, t - 0.05], [hy - 0.1, t - 0.05], ...side(1).reverse()]; }, (p, n, j) => { const m = Math.min(j, 12 - j); return m >= 6 ? DK : m === 4 ? RD : m % 2 ? WD : W2; }, { shade: 0.35, bulge: 0.02, capColor: () => W2 });
  for (let j = 0; j < 9; j++) onSlope(k, o, slab(L * (0.97 - (j * 7 % 3) * 0.012), 0.12, (2 * hy - 0.9) / 9 - 0.05, 0.05, 0.03), ['#d9a066', '#c98a55', '#cf955c'][j * 2 % 3], 0, lerp(-hy + 0.8, hy - 0.8, j / 8), -0.09, { gloss: 0.12 });
  for (const s of [1, -1]) { onSlope(k, o, slab(L, 0.26, 0.42, 0.06, 0.05), W2, 0, s * (hy - 0.22), -0.02, { gloss: 0.2 }); for (let j = 0; j < 6; j++) { const x = lerp(-hx + 0.8, hx - 0.4, j / 5); k.add(cyl, DK, { at: [x, up(o, x) + 0.5, s * (hy - 0.22)], size: [0.13, 0.95, 0.13] }); k.add(ball, GO, { at: [x, up(o, x) + 1, s * (hy - 0.22)], size: 0.17, gloss: 1 }); } k.add(cyl, RO, { at: [0.2, h / 2 + 0.82, s * (hy - 0.22)], rot: [0, 0, slope(o) + Math.PI / 2], size: [0.08, L * 0.92, 0.08] }); for (const x of [1.6, 3.8, 6]) k.add(new T.CylinderGeometry(0.36, 0.36, 0.1, 14), DK, { at: [x, up(o, x) - 1.75, s * (hy - 0.12)], rot: across }); }
  for (const z of [-2, 0, 2]) { k.add(slab(0.14, 1.2, 1.3, 0.06, 0.04), GO, { at: [hx + 0.02, 1.7, z], gloss: 1 }); for (const e of [-0.27, 0.27]) k.add(box, '#ffe58a', { at: [hx + 0.1, 2.3, z + e], size: [0.06, 0.88, 0.42], glow: 0.7 }); } k.add(slab(0.24, 0.3, 2 * hy - 0.2, 0.05, 0.05), RD, { at: [hx, 1.1, 0] }); k.add(slab(0.26, 0.34, 2 * hy, 0.05, 0.05), GO, { at: [hx, h - 0.42, 0], gloss: 1 });
  arrows(k, o, '#fff3cf', { lift: 0.1 }); return '#5a3a04';
};
// 14 Toxic Wasteland: a slab of broken highway, rebar out of the end, propped up on its own rubble.
W[14] = (k, o, i) => {
  const { hx, hy, h } = o, r = seeded(o.seed), L = len(o), CO = '#a3a397', C2 = '#7d7e76', YE = '#f0c02e', BK = '#33323c', SL = '#9dff3a';
  crag(k, { ...o }, ['#4a4a4c', '#5f605c', '#6e6f69'], '#55555c', { seed: o.seed, step: 0.95, ledge: 0.3, rough: 0.45, wobble: 0, tops: 3, bulge: 0.1, n: 10 });
  for (const [a, b, z, t] of [[-0.5, -0.22, 0.05, 0.01], [-0.21, 0.16, 0, -0.012], [0.17, 0.5, -0.05, 0.02]]) { const x = (a + b) * hx, w = (b - a) * L, q = m => ({ rot: [0, t, slope(o), 'ZYX'], ...m }); onSlope(k, o, slab(w, 0.62, 2 * hy, 0.12, 0.06), CO, x, z, -0.62, q({ gloss: 0.1 })); onSlope(k, o, slab(w - 0.06, 0.08, 2 * hy - 0.7, 0.08, 0.02), '#4c4b57', x, z, -0.03, q({ gloss: 0.15 })); for (const s of [1, -1]) onSlope(k, o, box, YE, x, z + s * (hy - 0.75), 0.06, q({ size: [w - 0.14, 0.03, 0.16] })); }
  for (const s of [1, -1]) for (let j = 0; j < 6; j++) { const x = lerp(-hx + 2.4, hx - 0.6, j / 5); k.add(slab(0.9, Math.max(0.3, up(o, x) * 0.4), 0.7, 0.08, 0.08), j % 2 ? C2 : CO, { at: [x, 0, s * (hy - 0.05)], rot: [0, r() * 2, (r() - 0.5) * 0.4], shade: 0.4 }); }
  for (let j = 0; j < 7; j++) k.add(cyl, '#a85a3a', { at: [hx + 0.35, h - 0.36 + (r() - 0.5) * 0.1, lerp(-hy + 0.5, hy - 0.5, j / 6)], rot: [0, (r() - 0.5) * 0.8, Math.PI / 2 - 0.2 - r() * 0.5], size: [0.07, 1 + r() * 0.5, 0.07] });
  for (let j = 0; j < 12; j++) k.add(box, j % 2 ? YE : BK, { at: [hx + 0.03, 1.5, lerp(-hy + 0.32, hy - 0.32, j / 11)], size: [0.14, 0.7, 0.62], gloss: 0.3 }); for (const z of [-1.7, 1.3]) k.add(ball, SL, { at: [hx + 0.05, 0.6, z], size: [0.3, 0.7, 0.6], glow: 0.5 });
  arrows(k, o, '#fffdf0', { lift: 0.09 }); return '#2c5a08';
};
// 15 Cosmic Nebula: a comet come to rest: ride up its tail to the rock.
W[15] = (k, o, i) => {
  const { hx, hy, h } = o, r = seeded(o.seed), BA = ['#5ae0ff', '#5a9dff', '#7a6bff', '#a85cff', '#d85cf0', '#a85cff', '#7a6bff', '#5a9dff', '#5ae0ff'], n = BA.length;
  loft(k, o, 14, (x, q) => { const t = up(o, x), f = Math.sin(q * 1.1 + i) * 0.1; return [[-hy + 0.35, -0.7], [-hy + f * 0.6, t * 0.45], ...Array.from({ length: n + 1 }, (_, j) => [lerp(-hy + 0.2, hy - 0.2, j / n) + (j && j < n ? f * Math.sin(j * 1.7) * 2.4 : 0), t - (j === 0 || j === n ? 0.12 : 0) + (j % 2 ? 0.05 : -0.03)]), [hy + f * 0.6, t * 0.45], [hy - 0.35, -0.7]]; },
    (p, q, j) => j >= 100 ? '#473d78' : j < 2 || j > n + 1 ? (Math.min(j, n + 3 - j) ? '#4a3aa8' : '#2f2670') : blend(BA[j - 2], '#ffffff', 0.05 + 0.25 * (1 - (p[0] + hx) / (2 * hx))), { gloss: 0.8, glow: (x, y) => 0.16 + 0.1 * (1 - (x + hx) / (2 * hx)), bulge: 0.2 });
  for (let j = 0; j < 6; j++) { const z = lerp(-hy + 0.75, hy - 0.75, j / 5); rock(k, 0.95, h * (0.72 + (j % 2) * 0.16), 0.85, j % 2 ? '#5a4f8e' : '#6b5fa6', o.seed + j, { at: [hx - 0.35, 0, z], boxy: 0.3, cap: '#8376c0', rough: 0.24 }); }
  for (let j = 0; j < 8; j++) crystal(k, 0.24, 0.9 + r() * 0.7, ['#5ae0ff', '#ffd36a', '#ff7ae0'][j % 3], { at: [hx + 0.35, 0.5 + r() * 1.6, lerp(-hy + 0.5, hy - 0.5, j / 7)], rot: [(r() - 0.5) * 0.6, 0, -1.1], glow: 0.6 });
  for (let j = 0; j < 26; j++) { const x = lerp(-hx + 0.4, hx - 1.4, r()), z = (r() < 0.5 ? 1 : -1) * lerp(2.1, hy - 0.3, r()); onSlope(k, o, box, j % 3 ? '#ffffff' : '#ffe58a', x, z, 0.12, { size: 0.12 + r() * 0.12, turn: r() * 3, glow: 0.9 }); }
  arrows(k, o, '#fff3b0', { lift: 0.14, wide: 0.9 }); return '#2c3c90';
};
// Long parts need joints before they can bend: halve every triangle edge that spans too much ground.
function split(k, max) {
  const F = [['pos', 3], ['nor', 3], ['col', 3], ['fx', 2]], out = { pos: [], nor: [], col: [], fx: [] }, stack = [];
  for (let t = 0; t < k.pos.length / 9; t++) {
    stack.push([0, 1, 2].map(i => F.map(([f, n]) => k[f].slice((t * 3 + i) * n, (t * 3 + i + 1) * n))));
    while (stack.length) {
      const q = stack.pop(); let far = max, e = -1; for (let i = 0; i < 3; i++) { const d = Math.abs(q[i][0][0] - q[(i + 1) % 3][0][0]); if (d > far) { far = d; e = i; } }
      if (e < 0) { for (const v of q) F.forEach(([f], i) => out[f].push(...v[i])); continue; }
      const a = q[e], b = q[(e + 1) % 3], c = q[(e + 2) % 3], m = a.map((x, i) => x.map((y, j) => (y + b[i][j]) / 2)); stack.push([a, m, c], [m, b, c]);
    }
  }
  Object.assign(k, out);
}
// Built flat, then laid over the curve of the planet, so both ends meet the ground and a snake rides right on the surface.
export function ramp(k, arena, o, i, R) {
  const light = W[arena](k, o, i), bend = (x, y, z) => { const l = Math.hypot(x, R, z), s = (R + y) / l; return [x * s, R * s - R, z * s]; };
  split(k, 2.6); for (let j = 0; j < k.pos.length; j += 3) { const p = bend(k.pos[j], k.pos[j + 1], k.pos[j + 2]); k.pos[j] = p[0]; k.pos[j + 1] = p[1]; k.pos[j + 2] = p[2]; } for (const s of k.spin) s[2] = bend(...s[2]);
  return light;
}
