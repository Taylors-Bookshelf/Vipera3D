// The Daily Run without any drawing: the track, the physics, and ghosts.
// Everything steps at exactly 1/120 s using only + - * / and comparisons, so the same steering gives the same race on every
// device. That's why a ghost is nothing but the steering: 30 readings a second, one letter each. Playing it back is the race itself.
import { seeded } from './sim.js';
export const WIDE = 6.2, L = 600, DT = 1 / 120, EVERY = 4;   // half the track's width, its length, one step, steps per steering reading
export const GRIP = 21, SLIDE = 5;                          // how closely the snake follows your finger, and the fastest it can cross the track
export const TOP = 28.6;                                   // speed flat out
const CAR = 0.62, SLOW = 16.5, MOUTH = 1.8, LONG = 1.5;   // MOUTH, LONG: how near a bug has to be, across and along
                                                            // CAR: how wide the snake counts as. SLOW: cruising speed
export const TURBO = 42, BURST = 1;                         // a speed power-up: how fast it throws you forward, and for how many seconds
export const MAXED = 0.94, KEEP = 0.8;                      // reach the first to hit top speed, stay above the second to keep it
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// One number, one track. x runs from -1 to 1 across; z from 0 to L along. Nothing on it reacts to the player.
const RUN_WORLDS = [7, 1, 4, 10, 3, 9, 12, 8, 13, 15, 6, 2, 11, 5, 14];
export const worldOf = day => RUN_WORLDS[(day - 1) % RUN_WORLDS.length];
// How hard a day is, 0 to 1. Days 1 to 10 climb steadily; after that every week runs from an easy Monday to a tough Sunday.
export const levelOf = day => day <= 10 ? (day - 1) / 9 : [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1][(day - 11) % 7];
const laid = new Map();
// The clear line is driven once on every new track, and anything it would touch is taken away, so a spotless lap always exists.
export function track(day) {
  if (laid.has(day)) return laid.get(day); const T = lay(day); for (let i = 0; i < 9; i++) { const s = driver(T); if (!s.bumps.length) break; T.rocks = T.rocks.filter((_, k) => !s.hit.has(k)); }
  if (laid.size > 40) laid.clear(); laid.set(day, T); return T;
}
function lay(day) {
  const r = seeded(4000 + day * 7919), hard = levelOf(day), T = { day, world: worldOf(day), line: [], rocks: [], food: [], pads: [] }, gap = 17 - 2.5 * hard, swing = 0.95 + 0.3 * hard, most = 1.4 + 1.5 * hard;
  let x = 0, easy = 0;                                       // easy: rows left where a power-up is still carrying you, which have at most one obstacle each
  for (let z = 40; z < L - 16; z += gap) {
    const was = x; x = clamp(x + (r() - 0.5) * 2 * swing * 0.62, -0.74, 0.74); T.line.push([z, x]);
    const room = easy > 0 ? 1.7 : 0.95, n = Math.min(easy-- > 0 ? 1 : 9, Math.floor(most + r())), row = [];
    for (let k = 0; k < 14 && row.length < n; k++) { const rad = 1.05 + r() * 0.75, q = r() * 1.7 - 0.85; if (Math.abs(q - x) * WIDE > rad + CAR + room && row.every(o => Math.abs(o.x - q) * WIDE > o.rad + rad + 0.3)) row.push({ z: z + (r() - 0.5) * 2.4, x: q, rad, kind: Math.floor(r() * 8) }); }
    T.rocks.push(...row);
    if (r() < 0.76) for (let k = 1; k < 4; k++) T.food.push({ z: z - gap + k * gap / 4, x: was + (x - was) * k / 4 });
    else for (const k of [0.3, 0.5]) T.food.push({ z: z + k * gap, x: clamp(-x, -0.8, 0.8) });
    if (T.line.length % 9 === 4) { T.pads.push({ z: z + gap * 0.5, x }); easy = 3; }       // a speed power-up, always on the clear line
  }
  for (const k of ['rocks', 'food']) T[k].sort((a, b) => a.z - b.z);       // step() looks from the nearest on, so these have to be in order
  return T;
}

export const letterOf = want => Math.round((clamp(want, -0.9, 0.9) + 0.9) / 1.8 * 63), wantOf = n => n / 63 * 1.8 - 0.9;
export const newRun = () => ({ n: 0, z: 0, x: 0, want: 0, v: 14, boost: 0.1, turbo: 0, food: new Set(), hit: new Set(), near: new Set(), pad: new Set(), bumps: [], shaves: 0, top: 0, bestTop: 0, streak: 0, splits: [], steer: [], done: false, ms: 0, events: [], f: 0, q: 0 });
// Advance one step. `want` is where the player is steering (-0.9 to 0.9); it's only read every fourth step.
export function step(T, s, want) {
  if (s.done) return; const ev = s.events;
  if (s.n % EVERY === 0) { const k = letterOf(want); s.steer.push(k); s.want = wantOf(k); }
  s.n++;
  s.x += clamp((s.want - s.x) * GRIP * DT, -SLIDE * DT, SLIDE * DT);
  const goal = s.turbo > 0 ? TURBO : SLOW + (TOP - SLOW) * s.boost; s.v += (goal - s.v) * (s.turbo > 0 ? 9 : goal > s.v ? 2.4 : 1.8) * DT; s.turbo = Math.max(0, s.turbo - DT); s.z += s.v * DT; s.boost = Math.max(0, s.boost - (0.02 + 0.06 * s.boost) * DT);
  const add = b => { s.boost = Math.min(1, s.boost + b); };
  while (s.f < T.food.length && T.food[s.f].z < s.z - 2) s.f++;             // both lists are looked at from the first thing still near
  for (let i = s.f; i < T.food.length && T.food[i].z < s.z + 2; i++) { const f = T.food[i]; if (!s.food.has(i) && Math.abs(f.z - s.z) < LONG && Math.abs(f.x - s.x) * WIDE < MOUTH) { s.food.add(i); add(0.052); ev.push({ type: 'food', i }); } }
  T.pads.forEach((p, i) => { if (!s.pad.has(i) && Math.abs(p.z - s.z) < 1.3 && Math.abs(p.x - s.x) * WIDE < 2.3) { s.pad.add(i); add(0.16); s.turbo = BURST; ev.push({ type: 'pad', i }); } });
  while (s.q < T.rocks.length && T.rocks[s.q].z < s.z - 8) s.q++;
  for (let i = s.q; i < T.rocks.length && T.rocks[i].z < s.z + 8; i++) {
    const o = T.rocks[i], dz = o.z - s.z, dx = (o.x - s.x) * WIDE, side = Math.abs(dx) - o.rad - CAR;
    if (s.hit.has(i)) continue;
    if (dz * dz + dx * dx < (o.rad + CAR) * (o.rad + CAR)) { s.hit.add(i); s.boost *= 0.45; s.turbo = 0; s.v = 6; s.streak = 0; s.bumps.push([s.z, s.x]); ev.push({ type: 'bump', i }); }
    else if (dz < 0 && !s.near.has(i)) { s.near.add(i); if (side < 0.75) { s.shaves++; add(0.035); ev.push({ type: 'shave', i }); } }
  }
  const was = s.streak; if (s.boost >= (s.streak ? KEEP : MAXED)) { s.streak++; s.top++; if (s.streak > s.bestTop) s.bestTop = s.streak; } else s.streak = 0; if (!was && s.streak) ev.push({ type: 'max' }); if (was && !s.streak) ev.push({ type: 'unmax' });
  while (s.splits.length < 9 && s.z >= L * (s.splits.length + 1) / 10) s.splits.push(s.n);
  if (s.z >= L) { s.done = true; s.ms = Math.round((s.n * DT - (s.z - L) / s.v) * 1000); ev.push({ type: 'finish' }); }
}
// Race a recording from start to finish. Used to check ghosts, draw share cards and time the bots.
export function replay(T, steer, each) { const s = newRun(); while (!s.done && s.n < 120 * 180) { step(T, s, wantOf(steer[Math.min(steer.length - 1, Math.floor(s.n / EVERY))])); each?.(s); s.events.length = 0; } return s; }
// A stand-in driver that follows the clear line, drifting off it now and then. slip 0 is spotless.
export function driver(T, slip = 0, seed = 1) {
  const r = seeded(seed), off = T.line.map(() => r() < slip ? (r() - 0.5) * 1.3 : 0), s = newRun();
  while (!s.done && s.n < 120 * 180) { let k = T.line.findIndex(p => p[0] > s.z + 1.2); if (k < 0) k = T.line.length - 1; const b = T.line[k], a = T.line[k - 1] || [b[0] - 17, 0], f = clamp((s.z + 3.5 - a[0]) / (b[0] - a[0]), 0, 1); step(T, s, a[1] + (b[1] - a[1]) * f + off[k] * (b[0] - s.z > 5 ? 1 : 0)); s.events.length = 0; }
  return s;
}

// --- Codes: what's inside a challenge link -------------------------------------------------------------------------
// V1.<kind>.<day>.<name>.<rest>   run: skin and steering, others: milliseconds and moves. Letters are web-safe, so no server is needed.
// The Run is on V3: its tracks and speeds changed on 2 January 2027, so an older race can't be replayed. Maze was a daily until then, and its
// links are still recognised, so whoever taps one is told.
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const pack = steer => { let out = ''; for (let i = 0; i < steer.length;) { let n = 1; while (steer[i + n] === steer[i] && n < 66) n++; if (n > 3) { out += '~' + AZ[steer[i]] + AZ[n - 4]; i += n; } else out += AZ[steer[i++]]; } return out; };   // ~ marks a held position
export const unpack = t => { const out = []; for (let i = 0; i < t.length; i++) if (t[i] === '~') { const v = AZ.indexOf(t[++i]), n = AZ.indexOf(t[++i]) + 4; for (let k = 0; k < n; k++) out.push(v); } else out.push(AZ.indexOf(t[i])); return out.every(v => v >= 0 && v < 64) ? out : null; };
const clean = s => String(s || '').replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 14);
export const encode = c => [c.kind === 'run' ? 'V3' : 'V1', c.kind, c.day, encodeURIComponent(clean(c.name)) || '-', ...(c.kind === 'run' ? [c.skin, pack(c.steer)] : [c.ms, c.moves + '-' + (c.restarts || 0)])].join('.');
export function decode(text) {
  const m = /V([123])\.(run|coil|burrow|maze)\.(\d{1,4})\.([^.\s]*)\.([a-z0-9]+)\.([\w~-]+)/.exec(String(text || '')); if (!m) return null; let name = ''; try { name = clean(decodeURIComponent(m[4])); } catch { }
  const c = { kind: m[2], day: +m[3], name: name === '-' ? '' : name }; if (!c.day) return null;
  if (c.kind === 'maze') return { ...c, gone: true }; if (c.kind === 'run' && m[1] < 3) return { ...c, old: true };
  if (c.kind !== 'run') { const [moves, again = 0] = m[6].split('-').map(Number); Object.assign(c, { ms: +m[5], moves, restarts: again }); return c.ms > 0 && moves >= 0 && again >= 0 ? c : null; }
  c.skin = m[5]; c.steer = unpack(m[6]); if (!c.steer || c.steer.length < 60 || c.steer.length > 6000) return null; const s = replay(track(c.day), c.steer); if (!s.done) return null; c.ms = s.ms; return c;   // the time is raced again, never taken on trust
}
