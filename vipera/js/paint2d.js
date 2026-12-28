// Flat drawings for the puzzle dailies and share cards: your own snake in its own colours, eggs, confetti.
export const INK = '#11323c', TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const spring = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + Math.exp(-6 * t) * Math.sin(t * 13 - Math.PI / 2) * (1 - t);
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], t))).join()})`; };
export const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
export const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
export const word = (g, t, x, y, size, c = '#fff', edge = 0, align = 'center', font = '"Lilita One", Nunito, sans-serif') => { g.font = size + 'px ' + font; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (edge) { g.lineWidth = edge; g.strokeStyle = INK; g.strokeText(t, x, y); } g.fillStyle = c; g.fillText(t, x, y); };

// Turn a run of points into evenly spaced samples with rounded corners. Points go from the head backwards.
export function smooth(pts, round, gap) {
  const line = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], u = Math.hypot(a[0] - b[0], a[1] - b[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]); if (u < 1e-6 || v < 1e-6) continue; const m = Math.min(round, u / 2), n = Math.min(round, v / 2);
    for (let k = 0; k <= 6; k++) { const t = k / 6, s = 1 - t; line.push([0, 1].map(j => s * s * (b[j] + (a[j] - b[j]) * m / u) + 2 * s * t * b[j] + t * t * (b[j] + (c[j] - b[j]) * n / v))); }
  }
  if (pts.length > 1) line.push(pts[pts.length - 1]);
  const out = [[...line[0]]]; let left = gap; for (let i = 1; i < line.length; i++) { let [x, y] = line[i - 1]; const [X, Y] = line[i]; let d = Math.hypot(X - x, Y - y); while (d >= left && d > 0) { x += (X - x) * left / d; y += (Y - y) * left / d; d -= left; out.push([x, y]); left = gap; } left -= d; } return out;
}
export const measure = pts => pts.reduce((d, p, i) => i ? d + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
// Cut a polyline (head first) to a length.
export function cut(pts, len) { const out = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d >= len) { if (len > 0) out.push([lerp(a[0], b[0], len / d), lerp(a[1], b[1], len / d)]); break; } len -= d; out.push(b); } return out; }

// skin: from config.js. w: body width. o: t clock, colors (per-length bands for share cards), wave 0-1 shine running down the body,
// gulp 0-1 jaw, face: angle for a snake too short to have one, shrink 0-1 (going down a hole), alpha, ghost.
export function snake(g, pts, w, skin, o = {}) {
  const t = o.t || 0, gap = Math.max(1.6, w * 0.09), s = smooth(pts, o.round ?? w * 0.62, gap), n = s.length, len = n * gap, own = skin.colors, dark = skin.ink || INK, ghost = o.ghost;
  const wide = i => { const d = i * gap, back = len - d; return w / 2 * (d < w * 1.1 ? lerp(0.82, 1, d / (w * 1.1)) : 1) * (o.even ? 1 : back < w * 2.6 ? lerp(o.tail || 0.34, 1, ease(back / (w * 2.6))) : 1); };
  const normal = i => { const a = s[Math.max(0, i - 2)], b = s[Math.min(n - 1, i + 2)], x = a[0] - b[0], y = a[1] - b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const strip = (grow, dx = 0, dy = 0) => { g.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = normal(i), r = wide(i) + grow; g.lineTo(s[i][0] - y * r + dx, s[i][1] + x * r + dy); } for (let i = n - 1; i >= 0; i--) { const [x, y] = normal(i), r = wide(i) + grow; g.lineTo(s[i][0] + y * r + dx, s[i][1] - x * r + dy); } g.closePath(); };
  // Bends tighter than the body would pinch a plain outline, so the body is laid down as overlapping discs instead.
  const discs = (grow, color, dx = 0, dy = 0) => { g.beginPath(); for (let i = 0; i < n; i++) { const x = s[i][0] + dx, y = s[i][1] + dy, r = Math.max(0.5, wide(i) + grow); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fillStyle = color; g.fill('nonzero'); };
  g.save(); if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  if (!ghost) discs(w * 0.09, '#11323c38', 0, w * 0.16);
  discs(w * 0.1, ghost ? '#5b7fc0' : INK);
  const span = o.colors ? len / o.colors.length : w * 0.72, flow = skin.pattern === 'flow', bands = o.colors || skin.pattern === 'bands' || flow;
  for (let i = n - 1; i >= 0; i--) {
    const d = i * gap; let c = ghost ? '#ffffff' : bands ? (o.colors || own)[Math.floor(d / span) % (o.colors || own).length] : own[0];
    if (flow && !o.colors) { const f = d / span + t * 0.6, k = Math.floor(f); c = mix(own[k % own.length], own[(k + 1) % own.length], ease(f - k)); }
    if (o.wave !== undefined) { const q = Math.abs(d / len - (1 - o.wave) * 1.3 + 0.15); if (q < 0.12) c = c.startsWith('#') ? mix(c, '#ffffff', 0.75 * (1 - q / 0.12)) : '#fff'; }
    dot(g, s[i][0], s[i][1], wide(i), c);
  }
  // Markings
  if (!bands && !ghost) {
    const c = own[1]; if (skin.pattern === 'stripe') { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w * 0.24; g.beginPath(); for (let i = 0; i < n - 3; i++) g.lineTo(...s[i]); g.stroke(); }
    else for (let d = w * 1.35, k = 0; d < len - w * 0.5; d += w * 0.78, k++) { const i = Math.floor(d / gap), [x, y] = normal(i), r = wide(i), q = skin.pattern === 'nebula' ? own[1 + k % (own.length - 1)] : skin.pattern === 'chevron' ? own[own.length - 1] : c; g.save(); g.translate(...s[i]); g.rotate(Math.atan2(y, x)); g.fillStyle = q; g.beginPath(); if (skin.pattern === 'chevron') { g.moveTo(-r * 0.15, -r * 0.85); g.lineTo(r * 0.45, 0); g.lineTo(-r * 0.15, r * 0.85); g.lineTo(-r * 0.5, r * 0.85); g.lineTo(r * 0.05, 0); g.lineTo(-r * 0.5, -r * 0.85); } else if (skin.pattern === 'speckle' || skin.pattern === 'nebula') g.ellipse(0, k % 2 ? r * 0.28 : -r * 0.28, r * 0.46, r * 0.36, 0, 0, TAU); else { g.moveTo(-r * 0.55, 0); g.lineTo(0, -r * 0.62); g.lineTo(r * 0.55, 0); g.lineTo(0, r * 0.62); } g.closePath(); g.fill(); g.restore(); }
  }
  // Light along the top edge, shade along the bottom: enough to make it round
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [off, c, k] of [[-0.24, '#ffffff', 0.34], [0.3, dark, 0.2]]) { g.globalAlpha = (o.alpha ?? 1) * k; g.strokeStyle = c; g.lineWidth = w * (k > 0.3 ? 0.13 : 0.2); g.beginPath(); for (let i = 2; i < n - Math.min(n / 3, w * 1.2 / gap); i++) g.lineTo(s[i][0] + off * w * 0.45, s[i][1] + off * w); g.stroke(); } g.restore();
  // Tail beads
  if (!o.even && n > 6) { const [x, y] = normal(n - 1), e = s[n - 1], shake = Math.sin(t * 17) * 0.14; for (let k = 0; k < 3; k++) { const a = Math.atan2(-y, -x) + shake * k, r = w * (0.17 - k * 0.028), d = w * (0.1 + k * 0.22), px = e[0] + Math.cos(a) * d, py = e[1] + Math.sin(a) * d; dot(g, px, py, r + w * 0.07, ghost ? '#5b7fc0' : INK); dot(g, px, py, r, ghost ? '#fff' : k % 2 ? '#ffe9a8' : '#ffc14d'); } }
  if (o.noHead) { g.restore(); return; }
  // Head
  const look = n > 3 ? Math.atan2(...(([x, y]) => [y, x])(((a, b) => [a[0] - b[0], a[1] - b[1]])(s[0], s[Math.min(n - 1, Math.max(2, Math.round(w * 0.45 / gap)))]))) : o.face ?? 0;
  head(g, s[0][0], s[0][1], w * (1 - (o.shrink || 0) * 0.5), look, skin, o); g.restore();
}
export function head(g, x, y, w, turn, skin, o = {}) {
  const t = o.t || 0, k = w / 24, own = skin.colors, ghost = o.ghost, top = ghost ? '#ffffff' : skin.top || (skin.pattern === 'bands' || skin.pattern === 'flow' ? own[0] : own[0]), jaw = (o.gulp || 0) * 4;
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k);
  const flick = (t * 0.8) % 2; if (flick < 0.4 && !o.still) { const l = Math.sin(flick / 0.4 * Math.PI) * 13; g.strokeStyle = '#ff3f6c'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(14, 0); g.lineTo(17 + l * 0.6, 0); g.lineTo(18 + l, -3.4); g.moveTo(17 + l * 0.6, 0); g.lineTo(18 + l, 3.4); g.stroke(); }
  const shape = grow => { g.beginPath(); g.moveTo(-11 - grow, -9); g.bezierCurveTo(-8, -17 - grow - jaw, 6, -17 - grow - jaw, 13, -10 - grow); g.bezierCurveTo(20 + grow, -6, 20 + grow, 6, 13, 10 + grow); g.bezierCurveTo(6, 17 + grow + jaw, -8, 17 + grow + jaw, -11 - grow, 9); g.closePath(); };
  g.fillStyle = ghost ? '#5b7fc0' : INK; shape(2.7); g.fill(); g.fillStyle = top; shape(0); g.fill();
  if (!ghost && skin.mask) { g.save(); shape(0); g.clip(); g.globalAlpha *= 0.8; g.fillStyle = skin.mask; for (const s of [1, -1]) { g.beginPath(); g.ellipse(2, s * 14, 12, 4.4, s * 0.15, 0, TAU); g.fill(); } g.restore(); }
  g.save(); shape(0); g.clip(); g.globalAlpha *= 0.32; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(4, -3, 8, 3.4, -0.1, 0, TAU); g.fill(); g.restore();
  dot(g, 15.6, -2.7, 1.1, ghost ? '#5b7fc0' : INK); dot(g, 15.6, 2.7, 1.1, ghost ? '#5b7fc0' : INK);
  const blink = (t * 0.27) % 1 < 0.03 ? 0.12 : 1; for (const s of [1, -1]) { g.save(); g.translate(4.5, s * 9.5); g.scale(1, blink); dot(g, 0, 0, 6.6, ghost ? '#5b7fc0' : INK); dot(g, 0, 0, 4.9, '#fff'); dot(g, 1.1, 0, 3.4, ghost ? '#9db8e6' : skin.iris || '#ffd83a'); dot(g, 1.7, 0, 2.1, '#0a1420'); dot(g, 0.4, -1.4, 1.1, '#fff'); g.restore(); }
  g.restore();
}
const SPOTS = [[-0.34, -0.12, 0.13], [0.3, 0.16, 0.16], [-0.1, 0.42, 0.12], [0.16, -0.42, 0.1], [0.02, 0.05, 0.08]];
export function egg(g, x, y, r, o = {}) {                    // o: n the number, gold, tilt, dim, crack 0-1
  g.save(); g.translate(x, y); g.rotate(o.tilt || 0); if (o.dim) g.globalAlpha *= 0.4;
  const path = k => { g.beginPath(); g.moveTo(0, -r * 1.16 - k); g.bezierCurveTo(r * 0.66 + k, -r * 1.16 - k, r * 0.98 + k, -r * 0.3, r * 0.96 + k, r * 0.18); g.bezierCurveTo(r * 0.94 + k, r * 0.78 + k, r * 0.5, r * 1.04 + k, 0, r * 1.04 + k); g.bezierCurveTo(-r * 0.5, r * 1.04 + k, -r * 0.94 - k, r * 0.78 + k, -r * 0.96 - k, r * 0.18); g.bezierCurveTo(-r * 0.98 - k, -r * 0.3, -r * 0.66 - k, -r * 1.16 - k, 0, -r * 1.16 - k); g.closePath(); };
  g.fillStyle = '#11323c30'; g.beginPath(); g.ellipse(0, r * 1.05, r * 0.9, r * 0.28, 0, 0, TAU); g.fill(); path(r * 0.14); g.fillStyle = INK; g.fill(); path(0); g.fillStyle = o.gold ? '#ffd23f' : '#fffaf0'; g.fill(); g.save(); g.clip(); dot(g, r * 0.5, r * 0.75, r * 0.9, o.gold ? '#f2b21f' : '#f0dfcb'); path(-r * 0.12); g.fillStyle = o.gold ? '#ffd23f' : '#fffaf0'; g.globalAlpha *= 0.75; g.fill(); g.globalAlpha /= 0.75;
  if (o.n === undefined) for (const [a, b, c] of SPOTS) dot(g, a * r, b * r, c * r, o.gold ? '#fff3b0' : o.spot || '#ff8a5c'); g.globalAlpha *= 0.8; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-r * 0.4, -r * 0.55, r * 0.16, r * 0.28, 0.5, 0, TAU); g.fill(); g.restore();
  if (o.crack) { g.strokeStyle = INK; g.lineWidth = r * 0.12; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); const z = [[-0.95, 0.05], [-0.55, -0.22], [-0.25, 0.12], [0.08, -0.2], [0.42, 0.14], [0.68, -0.14], [0.95, 0.08]], m = Math.ceil(o.crack * (z.length - 1)); z.slice(0, m + 1).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * r, p[1] * r)); g.stroke(); }
  if (o.n !== undefined) word(g, o.n, 0, r * 0.06, r * 1.24, INK);
  g.restore();
}
export function shell(g, x, y, r, top, a) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.rect(-r * 2, top ? -r * 2 : 0, r * 4, r * 2); g.clip(); const c = [[-1.2, 0], [-0.6, -0.26], [-0.25, 0.12], [0.08, -0.22], [0.42, 0.14], [0.7, -0.14], [1.2, 0.06]]; g.beginPath(); g.moveTo(-r * 1.3, top ? -r * 1.5 : r * 1.5); for (const p of c) g.lineTo(p[0] * r, p[1] * r * 0.6 + (top ? -r * 0.1 : r * 0.12)); g.lineTo(r * 1.3, top ? -r * 1.5 : r * 1.5); g.closePath(); g.clip(); egg(g, 0, 0, r, { n: '' }); g.restore(); }

// Loose bits: confetti, crumbs, puffs. Call add() then draw() each frame.
export class Bits {
  constructor() { this.a = []; }
  add(x, y, colors, n = 14, speed = 160, o = {}) { for (let i = 0; i < n && this.a.length < 260; i++) { const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.75); this.a.push({ x, y, u: Math.cos(a) * v, v: Math.sin(a) * v - speed * 0.45, c: colors[i % colors.length], s: (o.size || 5) * (0.6 + Math.random() * 0.8), t: 0, life: (o.life || 0.8) * (0.6 + Math.random() * 0.6), r: Math.random() * TAU, w: (Math.random() - 0.5) * 14, g: o.fall ?? 420, sq: o.square }); } }
  draw(g, dt) { this.a = this.a.filter(p => (p.t += dt) < p.life); for (const p of this.a) { p.v += p.g * dt; p.x += p.u * dt; p.y += p.v * dt; p.r += p.w * dt; const k = 1 - p.t / p.life; g.save(); g.globalAlpha *= Math.min(1, k * 2); g.translate(p.x, p.y); g.rotate(p.r); if (p.sq) { g.fillStyle = p.c; g.fillRect(-p.s, -p.s * 0.55, p.s * 2, p.s * 1.1 * Math.abs(Math.cos(p.r * 1.7)) + 1); } else dot(g, 0, 0, p.s * k, p.c); g.restore(); } }
}
