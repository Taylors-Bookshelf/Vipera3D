// Species heads: a sculpted skull with painted scales, living eyes, and each species' own horns, hood or fins.
// z is forward, y up, x sideways; one unit is the body's radius.
import * as T from 'three';
import * as C from './config.js';
import { time, col, ramp, Kit, FINISH } from './look.js';
const { clamp, lerp } = C, TAU = Math.PI * 2, bell = (x, m, w) => Math.exp(-(((x - m) / w) ** 2)), tone = (c, k) => { const o = col(c); return k < 0 ? o.lerp(col('#0d0618'), -k) : o.lerp(col('#ffffff'), k); };

// Half-widths and heights from the neck (0) to the nose (1).
const AT = [0, 0.16, 0.34, 0.54, 0.74, 0.9, 1];
const SHAPES = {
  boa:    { w: [0.84, 1.0, 1.2, 1.05, 0.86, 0.74, 0.68], h: [0.76, 0.84, 0.88, 0.8, 0.6, 0.46, 0.38], long: 2.3, brow: 0.55, eye: 0.42 },
  slim:   { w: [0.82, 0.92, 1.04, 0.94, 0.75, 0.62, 0.55], h: [0.74, 0.8, 0.84, 0.77, 0.58, 0.44, 0.36], long: 2.25, brow: 0.35, eye: 0.44, plates: 1 },
  broad:  { w: [0.84, 1.14, 1.36, 1.16, 0.96, 0.85, 0.78], h: [0.74, 0.8, 0.82, 0.75, 0.58, 0.47, 0.4], long: 2.35, brow: 0.5, eye: 0.40 },
  viper:  { w: [0.74, 1.2, 1.52, 1.12, 0.79, 0.64, 0.54], h: [0.68, 0.76, 0.8, 0.78, 0.55, 0.4, 0.32], long: 2.5, brow: 1.15, eye: 0.40 },
  cobra:  { w: [0.88, 1.02, 1.14, 1.04, 0.88, 0.77, 0.7], h: [0.76, 0.82, 0.86, 0.8, 0.63, 0.5, 0.42], long: 2.2, brow: 0.75, eye: 0.41, plates: 1, hood: 1 },
  horned: { w: [0.74, 1.24, 1.56, 1.16, 0.88, 0.8, 0.72], h: [0.68, 0.76, 0.8, 0.78, 0.58, 0.46, 0.4], long: 2.45, brow: 1, eye: 0.39 },
  crest:  { w: [0.8, 1.08, 1.32, 1.07, 0.79, 0.65, 0.56], h: [0.74, 0.82, 0.86, 0.8, 0.58, 0.44, 0.36], long: 2.45, brow: 0.95, eye: 0.41 },
  frill:  { w: [0.82, 1.04, 1.24, 1.04, 0.8, 0.67, 0.6], h: [0.74, 0.82, 0.88, 0.82, 0.62, 0.48, 0.4], long: 2.3, brow: 0.5, eye: 0.4 },
  wyrm:   { w: [0.8, 1.1, 1.36, 1.1, 0.85, 0.74, 0.66], h: [0.74, 0.82, 0.88, 0.82, 0.62, 0.5, 0.42], long: 2.6, brow: 1, eye: 0.41 },
  boss:   { w: [0.86, 1.34, 1.66, 1.3, 1.02, 0.93, 0.85], h: [0.82, 0.92, 1.0, 0.94, 0.72, 0.6, 0.5], long: 2.85, brow: 1.45, eye: 0.39 },
};
const EYE_T = 0.6, EYE_A = 0.88;                           // where the eye sits: along the head, and round from the top
function curve(v) {
  const n = AT.length, m = v.map((y, i) => i === 0 || i === n - 1 ? 0 : (v[i + 1] - v[i - 1]) / (AT[i + 1] - AT[i - 1]));
  return t => { let i = 0; while (i < n - 2 && t > AT[i + 1]) i++; const h = AT[i + 1] - AT[i], s = clamp((t - AT[i]) / h, 0, 1), a = s * s, b = a * s; return (2 * b - 3 * a + 1) * v[i] + (b - 2 * a + s) * h * m[i] + (3 * a - 2 * b) * v[i + 1] + (b - a) * h * m[i + 1]; };
}
function sculpt(sh) {
  const w = curve(sh.w), h = curve(sh.h), cap = t => { const k = t > 0.8 ? (t - 0.8) / 0.2 : t < 0.12 ? (0.12 - t) / 0.12 : 0; return Math.pow(Math.max(0, 1 - k ** 2.3), 1 / 2.1); };
  const lip = t => -0.2 + 0.2 * (1 - t) ** 2 + 0.05 * bell(t, 0.97, 0.12);
  return (t, a, lower) => {
    const s = Math.sin(a), c = Math.cos(a), k = cap(t), W = w(t) * k * (lower ? 0.95 : 1), H = h(t), m = lip(t), up = Math.abs(a);
    let x = Math.sign(s) * Math.abs(s) ** 0.86 * W, y;
    if (lower) y = c >= 0 ? m - 0.03 - 0.05 * c : m - 0.03 - H * 0.58 * k * Math.abs(c) ** 0.8;
    else {
      y = c >= 0 ? m + (H - m) * lerp(0.35, 1, k) * k ** 0.4 * c ** 0.82 : m + 0.08 * c * k;
      const d = sh.brow * (0.17 * bell(t, EYE_T + 0.01, 0.13) * bell(up, 0.66, 0.2) + 0.06 * bell(t, 0.76, 0.1) * bell(up, 0.62, 0.17)) + 0.09 * bell(t, 0.3, 0.12) * bell(up, 1.2, 0.36)
        - 0.05 * bell(up, 0, 0.14) * bell(t, 0.42, 0.22) - 0.07 * bell(t, 0.925, 0.022) * bell(up, 0.72, 0.13) - 0.1 * bell(t, EYE_T, 0.075) * bell(up, EYE_A + 0.06, 0.2) + 0.04 * bell(up, 1.42, 0.13);
      x += s * d * k; y += Math.max(0, c + 0.15) * d * k;
    }
    return [x, y, -0.95 + t * sh.long * (lower ? 0.965 : 1)];
  };
}
function shell(f, nt, na, lower) {                         // the surface of f as a mesh; huv = place in the painted texture
  const P = [], U = [], I = [];
  for (let i = 0; i <= nt; i++) { const e = i / nt, t = e - Math.sin(e * TAU) * 0.055; for (let j = 0; j <= na; j++) { const a = (j / na - 0.5) * TAU; P.push(...f(t, a, lower)); U.push(0.5 + a / TAU, t, lower ? 0 : 1); } }
  for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('huv', new T.Float32BufferAttribute(U, 3)); g.computeVertexNormals(); return g;
}

// A tapering, curved piece through some points: horn, spine, flame or fang. thin < 1 flattens it across `face`.
function blade(pts, { w = 0.2, thin = 1, face = null, flare = 0, from = '#ffe6b0', to = '#8a5a3c', ridges = 0, belly = 0 } = {}) {
  if (!face) { const d = pts[pts.length - 1].map((v, i) => Math.abs(v - pts[0][i])), m = d.indexOf(Math.min(...d)); face = [0, 1, 2].map(i => +(i === m)); }
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n = ridges ? 40 : 18, k = 10, P = [], K = [], I = [], F = new T.Vector3(...face), A = col(from), B = col(to), o = new T.Vector3(), t = new T.Vector3(), b = new T.Vector3(), f = new T.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n; c.getPoint(u, o); c.getTangent(u, t); b.crossVectors(t, F).normalize(); f.crossVectors(b, t).normalize();
    const r = w * ((1 - u ** 1.5) * (1 + belly * Math.sin(u * Math.PI)) + 0.02 + flare * bell(u, 0.06, 0.1)) * (1 + (ridges ? 0.09 * Math.cos(u * ridges * TAU) * (1 - u) : 0)), q = A.clone().lerp(B, C.clamp(u * 1.25, 0, 1) ** 1.1).multiplyScalar(ridges ? 1 - 0.34 * (0.5 - 0.5 * Math.cos(u * ridges * TAU)) * (1 - u) : 1);
    for (let j = 0; j <= k; j++) { const a = j / k * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r * thin; P.push(o.x + b.x * x + f.x * y, o.y + b.y * x + f.y * y, o.z + b.z * x + f.z * y); K.push(q.r, q.g, q.b); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, d = a + k + 1; I.push(a, d, a + 1, a + 1, d, d + 1); }
  const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('tint', new T.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g;
}
// A webbed fin stretched between spines, with a scalloped edge. Visible from both sides.
function web(spines, root, edge, flip) {
  const P = [], K = [], I = [], A = col(root), B = col(edge), nu = 8, nv = 7;
  for (let s = 0; s < spines.length - 1; s++) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, cut = 1 - 0.3 * Math.sin(u * Math.PI), q = A.clone().lerp(B, v ** 1.3).multiplyScalar(1 - 0.35 * Math.max(bell(u, 0, 0.1), bell(u, 1, 0.1)) + 0.2 * bell(v, 1, 0.12));
    for (let x = 0; x < 3; x++) { const b0 = lerp(spines[s][0][x], spines[s + 1][0][x], u), t0 = lerp(spines[s][1][x], spines[s + 1][1][x], u); P.push(b0 + (t0 - b0) * v * cut + (x === 2 ? -0.12 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI) : 0)); } K.push(q.r, q.g, q.b);
  }
  for (let s = 0; s < spines.length - 1; s++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = s * (nu + 1) * (nv + 1) + i * (nv + 1) + j, b = a + nv + 1; flip ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('tint', new T.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g;
}
class HeadKit extends Kit {
  constructor() { super(); this.huv = []; }
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, tint = g.attributes.tint, h = g.attributes.huv, n = g.attributes.position.count; let i = 0;
    super.add(g, color, tint ? { ...o, paint: () => new T.Color(tint.getX(i), tint.getY(i), tint.getZ(i++)) } : o);
    for (let j = 0; j < n; j++) h ? this.huv.push(h.getX(j), h.getY(j), h.getZ(j)) : this.huv.push(0, 0, 0); return this;
  }
  build() { const g = super.build(); g.setAttribute('huv', new T.Float32BufferAttribute(this.huv, 3)); return g; }
}
// An eyeball whose huv measures the angle from its gaze: x towards the nose, y towards the brow.
function eyeball(axis) {
  const g = new T.SphereGeometry(1, 22, 16).toNonIndexed(), p = g.attributes.position, A = new T.Vector3(...axis).normalize(), F = new T.Vector3(0, 0, 1).addScaledVector(A, -A.z).normalize(), U = new T.Vector3().crossVectors(F, A); if (U.y < 0) U.negate();
  const h = new Float32Array(p.count * 3), d = new T.Vector3(); for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); const a = Math.acos(clamp(d.dot(A), -1, 1)), x = d.dot(F), y = d.dot(U), l = Math.hypot(x, y) || 1; h[i * 3] = x / l * a; h[i * 3 + 1] = y / l * a; h[i * 3 + 2] = 2; }
  g.setAttribute('huv', new T.BufferAttribute(h, 3)); return g;
}

// --- Painted skin ----------------------------------------------------------------------------
// The canvas is the skull unrolled: across = round the head (0 = top), down = neck to nose.
function paintSkull(k, sh, size, boss) {
  const cv = document.createElement('canvas'), W = cv.width = size * 2, H = cv.height = size, g = cv.getContext('2d'), X = a => (0.5 + a / TAU) * W, Y = t => t * H, css = c => '#' + col(c).getHexString(), wide = curve(sh.w);
  const [c0, c1 = c0, c2 = c1] = k.colors, base = k.top || c0, dark = '#' + tone(base, -0.62).getHexString(), light = '#' + tone(base, 0.42).getHexString(), mark = k.mark || c1, lipc = k.lip || k.belly;
  const both = f => { for (const s of [1, -1]) f(s); };
  const path = (pts, s = 1, close = true) => { g.beginPath(); const n = pts.length, P = pts.map(([a, t]) => [X(a * s), Y(t)]); if (close) { g.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2); for (let i = 0; i < n; i++) { const q = P[(i + 1) % n]; g.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + q[0]) / 2, (P[i][1] + q[1]) / 2); } } else { g.moveTo(...P[0]); for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); g.lineTo(...P[n - 1]); } };
  const fill = (pts, c, a = 1) => both(s => { path(pts, s); g.globalAlpha = a; g.fillStyle = css(c); g.fill(); g.globalAlpha = 1; });
  const line = (pts, c, w, a = 1) => both(s => { path(pts, s, false); g.globalAlpha = a; g.strokeStyle = css(c); g.lineWidth = w * H; g.lineCap = g.lineJoin = 'round'; g.stroke(); g.globalAlpha = 1; });
  const soft = (a, t, r, c, o) => both(s => { g.save(); g.translate(X(a * s), Y(t)); g.scale(W / TAU / (H / sh.long) , 1); const q = r * H, d = g.createRadialGradient(0, 0, 0, 0, 0, q), h = css(c); d.addColorStop(0, h + Math.round(o * 255).toString(16).padStart(2, '0')); d.addColorStop(1, h + '00'); g.fillStyle = d; g.fillRect(-q, -q, q * 2, q * 2); g.restore(); });
  const seed = [...k.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7); let sd = Math.abs(seed) % 9973 + 1; const rand = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  // Ground colour: rich on top, paling into the lips
  { const q = g.createLinearGradient(0, 0, W, 0), stop = (a, c) => both(s => q.addColorStop(0.5 + a * s / TAU, css(c))); const rich = (c, l) => col(c).offsetHSL(0, 0.12, l); stop(0, rich(base, 0.05)); stop(0.6, rich(base, 0.015)); stop(1.02, tone(base, -0.12)); stop(1.24, tone(base, 0.05).lerp(col(lipc), 0.4)); stop(1.34, lipc); stop(1.6, lipc); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  if (k.pattern === 'flow') { const q = g.createLinearGradient(0, 0, 0, H), n = k.colors.length; for (let i = 0; i <= 6; i++) q.addColorStop(i / 6, css(k.colors[(i * (n > 4 ? 1 : 1)) % n])); g.fillStyle = q; g.fillRect(X(-1.26), 0, X(1.26) - X(-1.26), H); }
  // Crown markings
  const kind = k.crown || 'spear';
  if (kind === 'spear') { fill([[0, 0.86], [0.2, 0.72], [0.52, 0.42], [0.62, 0.2], [0.5, -0.1], [0, -0.1]], tone(mark, -0.45)); fill([[0, 0.82], [0.15, 0.7], [0.44, 0.41], [0.52, 0.2], [0.42, -0.1], [0, -0.1]], mark); fill([[0, 0.5], [0.13, 0.36], [0.2, 0.18], [0.14, -0.1], [0, -0.1]], tone(base, 0.18)); }
  if (kind === 'bar') { fill([[0, 0.36], [0.6, 0.3], [1.3, 0.2], [1.3, 0.08], [0.6, 0.14], [0, 0.2]], mark); fill([[0, 0.88], [0.3, 0.86], [0.55, 0.78], [0.3, 0.76], [0, 0.78]], mark, 0.85); }
  if (kind === 'fleck') { fill([[0, 0.8], [0.16, 0.64], [0.1, 0.5], [0.3, 0.4], [0.2, 0.26], [0.36, 0.12], [0, 0.04]], '#f6ffe6', 0.92); fill([[0, 0.56], [0.1, 0.42], [0.16, 0.24], [0, 0.16]], tone(base, 0.02)); for (let i = 0; i < 26; i++) { const a = 0.4 + rand() * 0.8, t = 0.05 + rand() * 0.8; fill([[a - 0.03, t], [a, t + 0.018], [a + 0.03, t], [a, t - 0.018]], '#f6ffe6', 0.8); } }
  if (kind === 'coral') { fill([[0, 1.05], [2, 1.05], [2, 0.76], [1, 0.73], [0.5, 0.7], [0, 0.68]], '#2b2733'); fill([[0, 0.5], [0.6, 0.48], [1.7, 0.5], [1.7, 0.2], [0.8, 0.22], [0, 0.24]], '#ffe04a'); fill([[0, 0.19], [1.7, 0.16], [1.7, -0.1], [0, -0.1]], '#2b2733', 0); }
  if (kind === 'python') { fill([[0, 1.05], [0.42, 1.0], [0.66, 0.72], [0.78, 0.46], [0.72, 0.2], [0.4, 0.02], [0, -0.05]], tone(base, -0.35)); fill([[0.7, 0.95], [0.86, 0.7], [0.94, 0.44], [0.9, 0.08], [1.14, 0.05], [1.16, 0.4], [1.02, 0.7], [0.88, 0.95]], c1); fill([[0, 0.36], [0.2, 0.28], [0.16, 0.12], [0, 0.08]], c1, 0.9); }
  if (kind === 'cobra') { for (const [t, w] of [[0.1, 0.075], [0.28, 0.06]]) fill([[0, t + 0.1 + w], [0.5, t + 0.02 + w], [1.25, t - 0.12 + w], [1.25, t - 0.12], [0.5, t + 0.02], [0, t + 0.1]], '#f0dc7c', 0.95); fill([[0.95, 0.95], [1.05, 0.7], [1.2, 0.35], [1.32, 0.3], [1.28, 0.7], [1.12, 0.95]], '#f0dc7c', 0.7); }
  if (kind === 'leaf') { fill([[0, 1.0], [0.36, 0.86], [0.6, 0.6], [0.95, 0.34], [0.9, 0.1], [0.5, -0.05], [0, -0.05]], tone(base, 0.4)); line([[0, 0.94], [0, 0.5], [0, 0.02]], c1, 0.02); fill([[1.0, 0.6], [1.12, 0.46], [1.62, 0.2], [1.62, 0.44], [1.4, 0.58]], tone(c1, -0.35)); fill([[1.02, 0.66], [1.4, 0.74], [1.62, 0.66], [1.5, 0.6]], tone(c1, -0.35)); }
  if (kind === 'circuit') { fill([[0, 0.96], [0.12, 0.8], [0.2, 0.55], [0.32, 0.3], [0.24, -0.1], [0, -0.1]], c1); fill([[0, 0.7], [0.05, 0.5], [0.1, 0.2], [0, -0.1]], tone(c1, 0.6)); line([[0.42, 0.9], [0.44, 0.74], [0.62, 0.42], [0.62, 0.02]], c1, 0.022); line([[0.78, 0.4], [0.9, 0.26], [0.9, 0.04]], '#ff4fa8', 0.026); }
  if (kind === 'flame') { fill([[0, 0.98], [0.2, 0.8], [0.34, 0.5], [0.66, 0.42], [0.5, 0.26], [0.86, 0.1], [0.5, -0.1], [0, -0.1]], '#d92a12'); fill([[0, 0.86], [0.12, 0.7], [0.2, 0.42], [0.4, 0.34], [0.28, 0.2], [0.5, 0.04], [0, -0.1]], '#ff9d1f'); fill([[0, 0.7], [0.07, 0.5], [0.14, 0.24], [0.1, -0.05], [0, -0.05]], '#fff06a'); }
  if (kind === 'nebula') { for (const [a, t, r, c, o] of [[0.3, 0.25, 0.3, '#ff7fe8', 0.9], [0.1, 0.55, 0.2, '#58d3ff', 0.75], [0.85, 0.3, 0.24, '#7a4dff', 0.8], [0.4, 0.8, 0.16, '#ff9ff0', 0.6]]) soft(a, t, r, c, o); for (let i = 0; i < 46; i++) { const a = rand() * 1.25, t = rand(), r = 0.004 + rand() ** 3 * 0.014; both(s => { g.fillStyle = '#fff'; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(X(a * s), Y(t), r * W * 0.6, r * H, 0, 0, 7); g.fill(); }); } g.globalAlpha = 1; }
  if (kind === 'prism') { fill([[0, 0.92], [0.18, 0.76], [0.12, 0.6], [0.34, 0.5], [0.22, 0.34], [0.46, 0.2], [0.3, -0.1], [0, -0.1]], '#fff7dc', 0.85); fill([[0, 0.6], [0.08, 0.44], [0.14, 0.2], [0, 0.0]], '#ff4b4b', 0.8); }
  if (kind === 'demon') { fill([[0, 1.02], [0.22, 0.86], [0.26, 0.66], [0.62, 0.5], [0.44, 0.38], [0.84, 0.2], [0.6, -0.1], [0, -0.1]], '#ff4a2e'); fill([[0, 0.9], [0.1, 0.72], [0.14, 0.5], [0.34, 0.36], [0.2, 0.22], [0.36, -0.1], [0, -0.1]], '#ffb02e'); fill([[1.0, 0.52], [1.14, 0.34], [1.3, 0.04], [1.08, 0.12], [0.94, 0.36]], '#ff4a2e'); line([[0.8, 0.92], [0.7, 0.78]], '#ffb02e', 0.024); }
  if (kind === 'blotch') for (const [a, t, r] of [[0, 0.62, 0.2], [0.42, 0.34, 0.2], [0, 0.12, 0.26], [0.95, 0.18, 0.16], [0.4, 0.82, 0.12]]) { const p = Array.from({ length: 9 }, (_, i) => { const q = i / 9 * TAU, d = r * (0.75 + rand() * 0.5); return [a + Math.sin(q) * d * 1.15, t + Math.cos(q) * d * 0.55]; }); fill(p, tone(mark, -0.4)); fill(p.map(([x, y]) => [a + (x - a) * 0.76, t + (y - t) * 0.76]), mark); }
  // A mask that runs from the nostril through the eye to the corner of the jaw
  if (k.mask !== 0) { const m = k.mask || tone(base, -0.7); fill([[0.9, 0.93], [0.88, 0.76], [0.84, 0.6], [0.92, 0.42], [1.02, 0.1], [1.28, 0.02], [1.26, 0.36], [1.18, 0.58], [1.06, 0.78], [0.98, 0.94]], m, 0.92); line([[0.84, 0.92], [0.8, 0.76], [0.74, 0.6], [0.84, 0.4], [0.96, 0.08]], light, 0.013, 0.75); }
  // Scales: rows of rounded edges pointing back, finer towards the nose; broad shields on colubrids and cobras
  const plated = (a, t) => sh.plates && t > 0.3 && Math.abs(a) < 0.78 * (t < 0.42 ? (t - 0.24) / 0.18 : 1);
  g.lineCap = 'round';
  for (let t = 0.02, j = 0; t < 0.95; j++) { const dt = lerp(0.066, 0.036, t), da = lerp(0.3, 0.2, t) / Math.max(0.6, wide(t)) * (dt / 0.055) ** 0.4; for (let i = -9; i <= 9; i++) { const a = (i + (j & 1) * 0.5) * da; if (Math.abs(a) > 1.27 || plated(a, t)) continue; const x = X(a), y = Y(t), rx = da / TAU * W * 0.52, ry = dt * H * 0.98;
    g.globalAlpha = 0.02 + rand() * 0.09; g.fillStyle = rand() < 0.5 ? '#fff' : '#000'; g.beginPath(); g.ellipse(x, y, rx * 0.9, ry * 0.85, 0, 0, 7); g.fill();
    g.globalAlpha = 0.38; g.strokeStyle = '#120818'; g.lineWidth = H * 0.0065; g.beginPath(); g.ellipse(x, y, rx, ry, 0, Math.PI, TAU); g.stroke();
    g.globalAlpha = 0.24; g.strokeStyle = '#fff'; g.lineWidth = H * 0.006; g.beginPath(); g.ellipse(x, y + H * 0.009, rx * 0.8, ry * 0.86, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } t += dt; }
  g.globalAlpha = 1;
  if (sh.plates) { const seam = p => { line(p, '#120818', 0.009, 0.55); line(p.map(([a, t]) => [a + 0.018, t + 0.012]), '#ffffff', 0.007, 0.3); };
    seam([[0, 0.3], [0, 0.35], [0, 0.44]]); seam([[0, 0.3], [0.3, 0.27], [0.62, 0.34], [0.76, 0.44]]); seam([[0, 0.45], [0.26, 0.47], [0.62, 0.44], [0.78, 0.46]]); seam([[0.24, 0.46], [0.2, 0.56], [0.25, 0.68]]); seam([[0, 0.7], [0.25, 0.68], [0.7, 0.7]]); seam([[0, 0.7], [0, 0.78], [0, 0.95]]); seam([[0, 0.82], [0.35, 0.81], [0.75, 0.84]]); }
  // Lips, mouth line with a slight smile, nostrils, heat pits
  for (let t = 0.3; t < 0.95; t += 0.062) line([[1.3, t + 0.006], [1.44, t], [1.57, t - 0.004]], '#3a1420', 0.0065, 0.42);
  line([[0.2, 0.985], [0.9, 0.955], [1.29, 0.9], [1.31, 0.6], [1.3, 0.32]], '#3a1420', 0.008, 0.4);
  both(s => { g.fillStyle = '#54142c'; g.fillRect(Math.min(X(1.6 * s), X(3.2 * s)), 0, Math.abs(X(1.6 * s) - X(3.2 * s)), H); g.fillStyle = '#ff8b9c'; g.fillRect(Math.min(X(1.86 * s), X(3.2 * s)), 0, Math.abs(X(1.86 * s) - X(3.2 * s)), H); });
  line([[1.6, 0.6], [1.6, 0.4], [1.54, 0.28], [1.36, 0.2]], '#2a0a18', 0.02); 
  soft(EYE_A, EYE_T, 0.17, '#0a0410', 0.6); soft(0.74, 0.925, 0.05, '#0a0410', 0.7); fill([[0.66, 0.925], [0.74, 0.945], [0.84, 0.92], [0.74, 0.908]], '#0a0410');
  if (sh === SHAPES.viper || sh === SHAPES.horned) fill([[1.02, 0.77], [1.09, 0.795], [1.17, 0.765], [1.09, 0.745]], '#0a0410', 0.9);
  if (sh === SHAPES.boa || sh === SHAPES.broad) for (let i = 0; i < 4; i++) fill([[1.4, 0.72 + i * 0.062], [1.45, 0.735 + i * 0.062], [1.5, 0.72 + i * 0.062], [1.45, 0.706 + i * 0.062]], '#2a0a18', 0.8);
  for (let i = 0; i < 4; i++) line([[0.62, 0.9], [0.6, 0.78], [0.6, 0.62], [0.72, 0.5]], '#ffffff', 0.05 - i * 0.012, 0.055);
  const x = new T.CanvasTexture(cv); x.flipY = false; x.colorSpace = T.SRGBColorSpace; x.wrapS = T.RepeatWrapping; x.anisotropy = 4; return x;
}

// --- Material: painted skin with raised scales, plain coloured parts, and eyes drawn in the shader --------
export function headMaterial(k, tex, boss) {
  const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }), rim = k.rim || k.colors[k.glow ? k.colors.length - 1 : 0];
  m.userData.u = { uTime: time, uSkin: { value: tex }, uRim: { value: col(rim).lerp(col('#ffffff'), 0.25).multiplyScalar(0.55) }, uFlash: { value: new T.Color(0, 0, 0) }, uIris: { value: col(k.iris || '#ffc83d') }, uIris2: { value: col(k.iris2 || tone(k.iris || '#ffc83d', -0.55)) },
    uLidCol: { value: tone(k.mask === 0 ? k.top || k.colors[0] : k.mask || k.top || k.colors[0], k.mask ? 0.12 : -0.28) }, uPupil: { value: new T.Vector2(0.2, 0.8) }, uLid: { value: new T.Vector3(0.6, -0.24, 0.85) }, uLook: { value: new T.Vector2() }, uSkinGlow: { value: (k.glow || 0) * 0.45 }, uEyeGlow: { value: boss ? 0.9 : k.glow ? 0.4 : 0.2 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fx; attribute vec3 huv; varying vec2 vFx; varying vec3 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = fx; vH = huv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFx; varying vec3 vH; uniform sampler2D uSkin; uniform vec3 uRim, uFlash, uIris, uIris2, uLidCol, uLid; uniform vec2 uPupil, uLook; uniform float uSkinGlow, uEyeGlow, uTime;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 lit = vec3(0.0); float gloss = vFx.y, bump = 0.0, isEye = step(1.5, vH.z);
        if (isEye > 0.5) {
          vec2 e = vH.xy, i = e - uLook; float aa = fwidth(e.y) + 0.01, rr = length(i) / 1.06, an = atan(i.y, i.x);
          float fib = 0.5 + 0.5 * sin(an * 23.0 + sin(an * 7.0) * 2.0);
          vec3 c = mix(uIris * 1.15, uIris2, smoothstep(0.45, 0.98, rr + fib * 0.12)); c *= 0.9 + 0.2 * fib * (1.0 - rr);
          c = mix(c, uIris * 1.5 + 0.1, 0.55 * smoothstep(0.14, 0.0, abs(length(i / uPupil) - 1.12)));
          c = mix(c, vec3(0.03, 0.015, 0.05), smoothstep(0.86, 1.0, rr));
          float pu = length(i / uPupil); c = mix(vec3(0.02, 0.01, 0.035), c, smoothstep(1.0 - aa * 3.0, 1.0 + aa * 3.0, pu));
          float lid = uLid.x + uLid.y * e.x - 0.10 * e.x * e.x; c *= mix(0.5, 1.0, smoothstep(0.0, 0.34, lid - e.y));
          float hi = smoothstep(0.21, 0.17, length(e - vec2(0.20, 0.24))) + 0.7 * smoothstep(0.11, 0.08, length(e - vec2(-0.30, -0.26)));
          c = mix(c, vec3(1.0), clamp(hi, 0.0, 1.0)); lit = c * (uEyeGlow + hi * 0.7); gloss = 0.95;
          float skin = max(smoothstep(-aa, aa, e.y - lid), max(smoothstep(-aa, aa, -uLid.z - e.y + 0.12 * e.x * e.x), smoothstep(1.32, 1.36, length(e))));
          float seam = 1.0 - smoothstep(0.05, 0.10, abs(e.y - lid)); vec3 ls = uLidCol * (1.0 - 0.18 * smoothstep(0.1, 0.9, e.y - lid)); c = mix(c, ls, skin); c = mix(c, vec3(0.04, 0.02, 0.05), seam * step(length(e), 1.34)); lit *= 1.0 - max(skin, seam); gloss = mix(gloss, 0.35, skin);
          diffuseColor.rgb = c;
        } else if (vH.z > 0.5) { vec3 x = texture2D(uSkin, vH.xy).rgb; diffuseColor.rgb = x; vec2 fw = fwidth(vH.xy); bump = dot(x, vec3(0.3, 0.59, 0.11)) * (1.0 - smoothstep(0.004, 0.010, max(fw.x * 2.0, fw.y))); lit = x * uSkinGlow; gloss = 0.5; }
        else lit = diffuseColor.rgb * vFx.x;`)
      .replace('#include <normal_fragment_maps>', `
        if (vH.z > 0.5 && isEye < 0.5) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec2 dh = clamp(vec2(dFdx(bump), dFdy(bump)), -0.12, 0.12) * length(sx) * 2.2; normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * r1 + dh.y * r2)); }`)
      .replace('#include <emissivemap_fragment>', 'vec3 rimC = uRim * (1.0 - 0.6 * isEye); totalEmissiveRadiance += lit + uFlash;').replace('#include <opaque_fragment>', FINISH);
  };
  m.customProgramCacheKey = () => 'head'; return m;
}

const heads = new Map(), ball = new T.SphereGeometry(1, 14, 10);
export function headOf(k, boss) {
  if (!heads.has(k.id)) heads.set(k.id, build(k, boss)); return heads.get(k.id);
}
function build(k, boss) {
  const sh = SHAPES[boss ? 'boss' : k.head] || SHAPES.boa, f = sculpt(sh), up = new HeadKit(), low = new HeadKit(), last = k.colors[k.colors.length - 1], top = k.top || k.colors[0], glow = k.glow ? 0.3 : 0, bone = k.horn || '#ffe9bd', at = (t, a, out = 0) => { const p = f(t, a), l = Math.hypot(p[0], p[1]); return [p[0] * (1 + out / l), p[1] * (1 + out / l), p[2]]; };
  up.add(shell(f, 38, 46), '#ffffff');
  const chin = col(k.chin || k.belly), gum = col('#ff8b9c'), edge = tone(k.chin || k.belly, -0.3);
  low.add(shell(f, 24, 28, true), chin, { gloss: 0.4, paint: (x, y, z) => { const t = (z + 0.95) / sh.long / 0.965, m = f(t, 1.5708, true)[1]; return y > m - 0.012 ? (Math.abs(x) > f(t, 1.5708, true)[0] * 0.86 ? chin : gum) : y > m - 0.07 ? edge : null; } });
  for (const s of [1, -1]) {
    const p = f(EYE_T, EYE_A * s), n = new T.Vector3(s * 0.74, 0.62, 0.3).normalize(), r = sh.eye, c = [p[0] - n.x * r * 0.3, p[1] - n.y * r * 0.3, p[2] - n.z * r * 0.3];
    up.add(eyeball([s * 0.6, 0.86, 0.3]), '#ffffff', { at: c, size: r, gloss: 1 });
    const fang = (t, l, w) => { const q = f(t, 1.45 * s); up.add(blade([[q[0] * 0.8, q[1] + 0.06, q[2]], [q[0] * 0.84, q[1] - l * 0.55, q[2] + 0.03], [q[0] * 0.78, q[1] - l, q[2] - 0.1]], { w, from: '#ffffff', to: '#ffe9c4' }), '#ffffff', { gloss: 1 }); };
    fang(0.84, boss ? 0.62 : 0.4, boss ? 0.1 : 0.075); if (boss) { fang(0.7, 0.34, 0.07); fang(0.58, 0.3, 0.065); fang(0.93, 0.26, 0.055); }
    const horn = (t, a, dir, len, w, o = {}) => { const b = at(t, a * s, -0.24), [ox, oy, oz] = dir, q = u => [b[0] + s * ox * len * u * (1 - 0.35 * u), b[1] + len * (oy * u + 0.34 * u * u), b[2] + oz * len * u]; up.add(blade([q(0), q(0.33), q(0.68), q(1)], { w, from: bone, to: k.hornTip || tone(bone, -0.6), ridges: Math.round(1.6 + len * 2), flare: w * 0.16, ...o }), bone, { gloss: 0.7, glow: o.glow || 0 }); };
    if (sh === SHAPES.horned) { horn(0.93, 0.3, [0.25, 0.85, 0.05], 0.62, 0.13); horn(0.88, 0.5, [0.45, 0.6, -0.1], 0.36, 0.09); horn(0.66, 0.6, [0.6, 0.7, -0.35], 0.62, 0.13); horn(0.57, 0.62, [0.75, 0.45, -0.5], 0.4, 0.1); }
    if (sh === SHAPES.viper) for (let i = 0; i < 3; i++) up.add(blade([at(0.66 - i * 0.07, 0.62 * s, -0.06), at(0.63 - i * 0.075, 0.68 * s, 0.13), at(0.57 - i * 0.08, 0.76 * s, 0.24 - i * 0.03)], { w: 0.11, thin: 0.5, from: tone(top, -0.2), to: k.colors[1] }), top, { gloss: 0.5, glow });   // lash scales over the eye
    if (sh === SHAPES.wyrm) { horn(0.4, 0.55, [0.5, 0.42, -0.95], 1.75, 0.23); horn(0.3, 1.0, [0.85, 0.1, -0.7], 0.95, 0.15); horn(0.9, 0.3, [0.25, 0.6, -0.1], 0.3, 0.1); up.add(web([[at(0.24, 1.2 * s, -0.06), [s * 1.75, 0.5, -0.9]], [at(0.18, 1.35 * s, -0.06), [s * 1.9, 0.12, -1.15]], [at(0.12, 1.5 * s, -0.06), [s * 1.55, -0.15, -1.5]]], '#a86bff', '#46b8ff', s < 0), '#fff', { glow: 0.3 }); up.add(web([[at(0.24, 1.2 * s, -0.06), [s * 1.75, 0.5, -0.9]], [at(0.18, 1.35 * s, -0.06), [s * 1.9, 0.12, -1.15]], [at(0.12, 1.5 * s, -0.06), [s * 1.55, -0.15, -1.5]]], '#a86bff', '#46b8ff', s > 0), '#fff', { glow: 0.3 }); }
    if (boss) { horn(0.42, 0.52, [0.62, 0.5, -0.9], 2.3, 0.33); horn(0.3, 0.95, [0.95, 0.2, -0.65], 1.35, 0.23); horn(0.2, 1.3, [1.0, -0.12, -0.6], 0.85, 0.17); horn(0.68, 0.58, [0.55, 0.6, -0.4], 0.55, 0.15); horn(0.93, 0.32, [0.2, 0.7, 0.05], 0.4, 0.13); for (let i = 0; i < 3; i++) { const q = f(0.75 - i * 0.16, 1.9 * s, true); low.add(blade([[q[0], q[1], q[2]], [q[0] * 1.14, q[1] - 0.12, q[2] - 0.06], [q[0] * 1.24, q[1] - 0.16, q[2] - 0.24]], { w: 0.1, from: bone, to: tone(bone, -0.5) }), bone, { gloss: 0.6 }); } }
  }
  if (sh === SHAPES.crest) for (let i = 0; i < 11; i++) {   // a mane of flames, swept back
    const a = lerp(-1.5, 1.5, i / 10), big = 1.35 - Math.abs(a) * 0.36 + (i % 2) * 0.22, b = at(0.2 + (i % 2) * 0.09, a, -0.08), x = Math.sin(a), y = Math.cos(a), sw = i % 2 ? 0.12 : -0.1;
    up.add(blade([b, [b[0] + x * big * 0.42, b[1] + y * big * 0.34, b[2] - big * 0.3], [b[0] + x * big * 0.62 + sw, b[1] + y * big * 0.56, b[2] - big * 0.68], [b[0] + x * big * 0.66 - sw, b[1] + y * big * 0.86, b[2] - big * 1.0]], { w: 0.24, thin: 0.34, face: [x, y, 0.5], belly: 0.45, from: '#e8330f', to: '#ffe95a' }), '#fff', { glow: 0.42, gloss: 0.5 });
  }
  if (sh === SHAPES.frill) {                                // a webbed fan, stars at the tips
    const sp = Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.95, 1.95, i / 8), l = 1.5 - Math.abs(a) * 0.2, x = Math.sin(a), y = Math.cos(a), b = at(0.2, a, -0.08); return [b, [x * (0.85 + l * 0.78), 0.12 + y * (0.62 + l * 0.78), -0.95 - l * 0.32]]; });
    for (const fl of [0, 1]) up.add(web(sp, '#4a2fd0', '#58d3ff', fl), '#fff', { glow: 0.32, gloss: 0.6 });
    for (const [b, t] of sp) { up.add(blade([b, b.map((v, i) => (v + t[i]) / 2), t], { w: 0.055, from: '#ff9ff0', to: '#ffffff' }), '#fff', { glow: 0.4 }); up.add(ball, '#fff3b0', { at: t, size: 0.085, glow: 0.9 }); }
  }
  if (sh === SHAPES.crest || sh === SHAPES.wyrm || boss) for (let i = 0; i < (boss ? 6 : 4); i++) {   // spines down the crown
    const t = (boss ? 0.72 : 0.62) - i * (boss ? 0.12 : 0.14), b = at(t, 0, -0.05), l = (boss ? 0.62 : 0.4) * (0.7 + 0.5 * Math.sin((i + 1) * 0.65)); up.add(blade([b, [0, b[1] + l * 0.55, b[2] - l * 0.2], [0, b[1] + l, b[2] - l * 0.85]], { w: 0.17, thin: 0.45, face: [1, 0, 0], from: boss ? '#ff4a2e' : k.colors[(i + 1) % k.colors.length], to: boss ? '#ffd23f' : last }), '#fff', { glow: glow + 0.15 });
  }
  if (sh.hood) {                                            // spread hood: ribbed, with spectacle marks
    const nx = 64, nz = 44, build = under => { const P = [], K = [], I = [], base = col(under ? k.belly : top), pale = col('#f0dc7c'), ink = col('#241d10');
      for (let i = 0; i <= nz; i++) for (let j = 0; j <= nx; j++) { const v = i / nz, u = j / nx * 2 - 1, w = lerp(0.72, 0.3, v) + 1.5 * Math.max(0, Math.sin(Math.PI * v ** 0.74)) ** 1.1 * (1 - 0.25 * v), x = u * w, thick = (0.62 * Math.exp(-2.6 * x * x) + 0.09 * (1 - u ** 6)) * (1 - v ** 2.5), y = (under ? -0.35 : 1) * thick + 0.16 - 0.14 * x * x - 0.35 * v * v, z = -0.15 - v * 2.15; P.push(x, y, z);
        const c = base.clone(), d = Math.hypot((Math.abs(x) - 0.92) / 1, (v - 0.42) * 2.4); if (!under) { c.multiplyScalar(1 - 0.16 * Math.sin(v * 44) * Math.abs(u)); if (d < 0.42) c.lerp(pale, 1 - C.clamp((d - 0.36) / 0.06, 0, 1)); if (d < 0.27) c.lerp(ink, 1 - C.clamp((d - 0.21) / 0.06, 0, 1)); if (d < 0.11) c.lerp(pale, 0.9); const br = Math.abs(v - 0.62 - 0.05 * Math.cos(x * 2.2)); if (br < 0.035 && Math.abs(x) < 0.95) c.lerp(pale, 0.95); if (Math.abs(u) > 0.93) c.lerp(pale, 0.7); } else if (Math.sin(v * 40) > 0.5) c.multiplyScalar(0.86); K.push(c.r, c.g, c.b); }
      for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const a = i * (nx + 1) + j, b = a + nx + 1; under ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('tint', new T.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g; };
    up.add(build(false), '#fff', { gloss: 0.35 }); up.add(build(true), '#fff', { gloss: 0.2 });
  }
  return { up: up.build(), low: low.build(), tex: paintSkull(k, sh, Math.min(innerWidth, innerHeight) < 560 ? 320 : 512, boss), long: sh.long };
}
