// Share cards: a picture and a few lines of text. Puzzle cards never show the answer.
import { INK, TAU, box, clamp, dot, lerp, mix, snake, word } from './paint2d.js';
import * as run from './run.js';
import { clock } from './runview.js';
import { seeded } from './sim.js';
import { dateName } from './release.js';
const NAME = { coil: 'Coil', burrow: 'Burrow', maze: 'Maze', run: 'Run' }, PACE = { coil: [9, 20], burrow: [8, 18], maze: [4, 9] }, Q = '#1f9d55', S = '#ffd23f', W = '#fff7e8';
const WORLD = { 1: ['#12303e', '#2a6f86'], 2: ['#3a1f33', '#a0603c'], 3: ['#17143a', '#6a67a0'], 4: ['#123c46', '#3f9a66'], 5: ['#5a5a9a', '#c9a9c4'], 6: ['#a5483f', '#f2a66a'], 7: ['#2b3f94', '#8fc4f5'], 8: ['#2c1a50', '#8a5fb8'], 9: ['#2a0f1c', '#b34a2e'], 10: ['#a4539c', '#ffa9c8'], 11: ['#1f4a44', '#7fb04e'], 12: ['#1b1242', '#6b5bc4'], 13: ['#1c7390', '#e6bd84'], 14: ['#33402a', '#8aa03e'], 15: ['#130a36', '#6a48b8'] };
// How quick each stretch was: one colour per egg.
export const pace = (kind, legs) => legs.map((t, i) => { const s = (t - (legs[i - 1] || 0)) / 1000, [a, b] = PACE[kind]; return s <= a ? 0 : s <= b ? 1 : 2; });
// The Run in ten parts: 0 clean, 1 mostly at top speed, 2 hit something.
export function parts(day, steer) { const T = run.track(day), top = Array(10).fill(0), all = Array(10).fill(0), hit = Array(10).fill(0), line = []; const s = run.replay(T, steer, s => { const k = Math.min(9, Math.floor(s.z / run.L * 10)); all[k]++; if (s.streak) top[k]++; if (s.n % 6 === 0) line.push([s.z, s.x, s.v, s.streak > 0]); }); for (const [z] of s.bumps) hit[Math.min(9, Math.floor(z / run.L * 10))]++; return { T, s, line, marks: all.map((n, i) => hit[i] ? 2 : top[i] > n / 2 ? 1 : 0) }; }

const curve = (f, n = 110) => Array.from({ length: n + 1 }, (_, i) => f(i / n)).reverse();
function art(g, r, skin) {
  if (r.kind === 'coil') { dot(g, 270, 165, 160, '#ffe2a0'); snake(g, curve(t => { const q = 132 - t * 102, a = 0.6 + t * 13; return [270 + Math.cos(a) * q * 1.12, 165 + Math.sin(a) * q]; }, 220), 33, skin, { t: 0.5, still: true, colors: bands(r) }); }
  if (r.kind === 'burrow') { const wave = t => [40 + t * 405, 175 + Math.sin(t * 9.2) * (82 - 20 * t)], p = curve(wave); g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[88, '#2f1a14'], [76, '#dda56b']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(q => g.lineTo(...q)); g.stroke(); } const [x, y] = p[0], a = g.createRadialGradient(x + 18, y, 4, x + 18, y, 42); a.addColorStop(0, '#070304'); a.addColorStop(0.7, '#1a0c0b'); a.addColorStop(1, '#6b3f2a'); g.fillStyle = a; g.beginPath(); g.arc(x + 18, y, 44, 0, TAU); g.fill(); snake(g, p.slice(9), 40, skin, { t: 0.5, still: true, colors: bands(r) }); }
  if (r.kind === 'maze') { const walk = [[70, 262], [70, 180], [170, 180], [170, 70], [270, 70], [270, 250], [380, 250], [380, 130], [474, 130], [474, 60]].reverse(); g.lineCap = g.lineJoin = 'round'; const lanes = [[[20, 180], [520, 180]], [[170, 20], [170, 310]], [[270, 20], [270, 310]], [[380, 20], [380, 310]], [[70, 90], [70, 310]], [[474, 40], [474, 310]], [[70, 70], [474, 70]], [[70, 262], [474, 262]]]; for (const [w, c, d] of [[66, '#0f4a2b', 0], [54, '#f3efc6', 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [a, b] of lanes) { g.moveTo(a[0], a[1] + d); g.lineTo(b[0], b[1] + d); } g.stroke(); } snake(g, walk, 32, skin, { t: 0.5, still: true, round: 26, colors: bands(r) }); }
  if (r.kind === 'run') piste(g, r, skin);
}
const bands = r => pace(r.kind, r.legs).map(k => [Q, S, W][k]).reverse();
// The track as a trail map, folded to fit, with the snake lying along the exact line you steered.
function piste(g, r, skin) {
  const { T, line, s } = parts(r.day, r.steer), half = 25, rows = 4, x0 = 90, x1 = 450, dy = 82, y0 = 293, bendR = dy / 2, straight = x1 - x0, arcL = Math.PI * bendR, total = rows * straight + (rows - 1) * arcL;
  const at = (z, x) => { let d = clamp(z / run.L, 0, 1) * total, row = 0; for (; ;) { const dir = row % 2 ? -1 : 1, y = y0 - row * dy; if (d <= straight || row === rows - 1) { const px = dir > 0 ? x0 + Math.min(d, straight) : x1 - Math.min(d, straight); return [px, y + dir * x * half]; } d -= straight; if (d <= arcL) { const a = d / arcL * Math.PI, cx = dir > 0 ? x1 : x0, cy = y - bendR, q = bendR + x * half; return [cx + dir * Math.sin(a) * q, cy + Math.cos(a) * q]; } d -= arcL; row++; } };
  const road = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let z = 0; z <= run.L; z += 3) g.lineTo(...at(z, 0)); g.stroke(); }; g.save(); g.translate(0, 9); road(half * 2 + 20, '#00000030'); g.restore(); road(half * 2 + 20, INK); road(half * 2 + 12, '#fff'); road(half * 2 + 4, '#dcefff');
  for (const o of T.rocks) { const [x, y] = at(o.z, o.x); dot(g, x, y + 1.5, o.rad * 3.1, '#11323c40'); dot(g, x, y, o.rad * 2.9, '#7f97b8'); dot(g, x - 1, y - 1, o.rad * 1.6, '#a9bdd8'); }
  const pts = line.map(([z, x]) => at(z, x)).reverse(), cols = Array.from({ length: 80 }, (_, i) => { const q = line[Math.min(line.length - 1, Math.floor((1 - (i + 0.5) / 80) * line.length))]; return q[3] ? '#ffc414' : q[2] < 11 ? '#ff5b4d' : q[2] < 18 ? '#8fd3ff' : '#2fc765'; });
  snake(g, pts, 15, skin, { t: 0.5, still: true, colors: cols, round: 1 });
  for (const [z, x] of s.bumps) { const [a, b] = at(z, x); g.save(); g.translate(a, b); g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? 6.5 : 15, h = i / 16 * TAU; g.lineTo(Math.cos(h) * q, Math.sin(h) * q); } g.closePath(); g.stroke(); g.fillStyle = '#ff5b4d'; g.fill(); g.restore(); }
  const flag = (z, c, k) => { const [x, y] = at(z, 0); g.strokeStyle = INK; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + k, y + 22); g.lineTo(x + k, y - 52); g.stroke(); g.fillStyle = INK; g.fillRect(x + k, y - 56, 46, 32); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.fillStyle = c ? c : (i + j) % 2 ? INK : '#fff'; g.fillRect(x + k + 3 + i * 10, y - 53 + j * 8.7, 10, 8.8); } }; flag(0, '#2fc765', -34); flag(run.L, null, -34);
}
// r: { kind, day, ms, moves, par, hints, legs } or for the run { day, ms, steer, bumps, top }
export function card(r, skin) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1080; c.height = 1350; g.scale(2, 2); const wd = WORLD[run.worldOf(r.day)], light = r.kind !== 'coil', ink = light ? '#fff' : INK; const a = g.createLinearGradient(0, 0, 0, 675); a.addColorStop(0, r.kind === 'run' ? wd[0] : { coil: '#ffc04d', burrow: '#8a5636', maze: '#2f9f4f' }[r.kind]); a.addColorStop(1, r.kind === 'run' ? wd[1] : { coil: '#ffb02e', burrow: '#5a3426', maze: '#1c7340' }[r.kind]); g.fillStyle = a; g.fillRect(0, 0, 540, 675);
  if (r.kind === 'run') { const q = seeded(r.day); for (let i = 0; i < 60; i++) dot(g, q() * 540, q() * 400, 0.8 + q() * 1.5, '#ffffff70'); }
  word(g, 'Daily ' + NAME[r.kind], 30, 44, 34, ink, 0, 'left'); word(g, dateName(r.day, 'short'), 510, 44, 26, ink, 0, 'right'); g.save(); g.translate(0, 76); art(g, r, skin); g.restore();
  word(g, big(r), 270, 478, r.kind === 'run' ? 92 : 100, ink); if (perfect(r)) { g.save(); g.translate(270, 398); g.rotate(-0.05); box(g, -92, -24, 184, 48, 24, INK); word(g, 'Perfect!', 0, 2, 32, '#ffd23f'); g.restore(); } const [note, key] = lines(r); const f = '900 '; g.font = f + '21px Nunito, sans-serif'; g.fillStyle = ink; g.textAlign = 'center'; g.fillText(note, 270, 544); g.font = f + '14.5px Nunito, sans-serif'; g.fillText(key, 270, 576);
  g.fillStyle = INK; g.fillRect(0, 603, 540, 72); word(g, r.kind === 'run' ? 'Can you catch my ghost?' : 'Can you beat it?', 30, 640, 27, '#fff', 0, 'left'); word(g, '3D', 510, 640, 28, '#ffd23f', 0, 'right'); g.font = '28px "Lilita One", Nunito, sans-serif'; const w3 = g.measureText('3D').width; word(g, 'Vipera ', 510 - w3, 640, 28, '#fff', 0, 'right'); return c;
}
const times = (n, one) => n === 0 ? 'no ' + one + 's' : n + ' ' + one + (n > 1 ? 's' : ''), cap = t => t[0].toUpperCase() + t.slice(1);
export const short = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// Burrow and Maze are won on moves and turns. After that, and in Coil from the start, fewer restarts win, and then the time. The Run is won on time.
export const counted = kind => kind === 'burrow' ? 'moves' : kind === 'maze' ? 'turns' : '';
export const big = r => r.kind === 'run' ? clock(r.ms) : counted(r.kind) ? r.moves + ' ' + counted(r.kind) : short(r.ms);
const order = (r, kind) => [counted(kind) ? r.moves : 0, r.restarts || 0, r.ms];
export const ahead = (a, b) => { const x = order(a, a.kind), y = order(b, a.kind), i = x.findIndex((v, i) => v !== y[i]); return i >= 0 && x[i] < y[i]; };
// A perfect puzzle: no restarts, no hints, and in Burrow and Maze the fewest moves or turns there can be.
export const perfect = r => r.kind !== 'run' && r.restarts === 0 && !r.hints && (r.par === undefined || r.moves === r.par);
export const full = r => r.kind === 'run' ? clock(r.ms) : [big(r), times(r.restarts || 0, 'restart'), ...(counted(r.kind) ? [short(r.ms)] : [])].join(', ');
export const lines = r => r.kind === 'run' ? [cap(`${times(r.bumps, 'bump')}, top speed held for ${(r.top / 120).toFixed(1)} s`), 'My exact line, start to finish. Gold: top speed. Red: a bump.'] : [(r.par === undefined ? '' : r.moves === r.par ? 'The fewest possible. ' : `Fewest is ${r.par}. `) + cap(times(r.restarts || 0, 'restart')) + ', ' + times(r.hints, 'hint') + (counted(r.kind) ? ', ' + short(r.ms) : ''), 'One band per egg: green quick, yellow steady, white slow'];
export function caption(r, link) { const sq = r.kind === 'run' ? parts(r.day, r.steer).marks.map(k => '🟩🟨🟥'.match(/./gu)[k]).join('') : pace(r.kind, r.legs).map(k => '🟩🟨⬜'.match(/./gu)[k]).join(''); return `Vipera ${NAME[r.kind]}, ${dateName(r.day)}\n${r.kind === 'run' ? big(r) + ', ' + times(r.bumps, 'bump') : perfect(r) ? `Perfect! ${full(r)}` : full(r)}\n${sq}` + (link ? '\n' + link : ''); }
