// Rival and boss brains. They steer the same way a player does (a direction), and only react to
// things a player of their size would have on screen.
import { clamp, lerp, turnOf, speedOf } from './config.js';
import { dot, tangent, spin, along, arc, angleTo, rnd, local } from './sim.js';

const q = [0, 0, 0, 0];
const FAN = [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.8, -1.8, 2.6, -2.6];

// Pick the heading closest to `want` that doesn't run into terrain or something that would hurt.
export function steer(m, s, want, rampOk) {
  const hazards = [];
  for (const o of m.snakes) {
    if (o === s || !o.alive || arc(o.p, s.p) > o.len + 18) continue;
    const step = Math.max(1, o.r);
    for (let d = 0; d <= o.len; d += step) {
      if (s.canBite(o, d)) continue;
      o.at(d, q); if (Math.abs(q[3] - s.alt) > s.r + o.r || arc(q, s.p) > 16) continue;
      hazards.push([q[0], q[1], q[2], o.thick(d) + s.r + 0.3]);
    }
    if (o.level > s.level && !s.armored) { const f = along(o.p, o.h, 3 + o.r); if (arc(f, s.p) < 16) hazards.push([...f, o.r * 2 + s.r + 1]); }
  }
  let best = want, score = 1e9;
  const probes = [s.r + 1.8, s.r + 4.5, s.r + 8.5];
  for (const a of FAN) {
    const d = spin(want, s.p, a); let c = Math.abs(a) + Math.abs(angleTo(s.h, d, s.p)) * 0.12;
    for (let i = 0; i < 3; i++) {
      const p = along(s.p, d, probes[i]), w = [6, 3, 1.2][i];
      for (const h of hazards) if (arc(p, h) < h[3]) { c += w; break; }
      for (const o of m.terrain) {
        if (s.level >= o.smash) continue; const l = local(o, p); if (!l) continue;
        if (o.type === 'circle') { if (Math.hypot(...l) < o.rad + s.r + 0.2) c += w; }
        else if (Math.abs(l[0]) < o.hx + s.r && Math.abs(l[1]) < o.hy + s.r) {
          if (o.type === 'ramp' && (s.ramp || (dot(d, o.u) > 0.75 && Math.abs(l[1]) < o.hy - s.r * 0.5))) { if (!rampOk && !s.ramp) c += w * 0.3; } else c += w;
        }
      }
    }
    if (c < score) { score = c; best = d; }
  }
  return best;
}

const lazy = s => clamp((s.level - s.brain.comfort) / (s.brain.comfort * 1.6), 0, 1);
const overlooks = (s, seed) => ((seed * 7919 + s.brain.seed) % 997) / 997 < lerp(s.brain.miss, 0.96, s.boss ? 0 : lazy(s));

function bestFood(m, s) {
  const b = s.brain, turn = speedOf(s.level) / turnOf(s.level), v = m.view(s.level), far = Math.min(24 + s.r * 3, Math.max(v.up, v.side));
  let best = null, top = 0;
  for (const it of m.items) {
    if (dot(it.p, s.p) < 0.8) continue;
    const d = arc(it.p, s.p); if (d > far || overlooks(s, it.seed) || !m.sees(s, it.p)) continue;
    const a = Math.abs(angleTo(s.h, tangent(it.p, s.p), s.p));
    if (d < turn * 2.2 && a > 0.9) continue;                // inside the turning circle: would just orbit it
    const val = (it.type === 'drop' ? lerp(0.6, 1.8, b.skill) : 1) / (d + 2 + a * 3); if (val > top) { top = val; best = it.p; }
  }
  for (const w of m.powers) if (w.on && arc(w.p, s.p) < far && m.sees(s, w.p) && !overlooks(s, w.slot * 31 + 7)) {
    const val = 3 / (arc(w.p, s.p) + 2); if (val > top) { top = val; best = w.p; }
  }
  return best;
}

export function think(m, s, dt) {
  const b = s.brain;
  b.rest -= dt; if (b.mode === 'hunt') b.chase += dt;
  if ((b.next -= dt) > 0) return;
  b.next = b.reaction * rnd(0.7, 1.3);
  let want = null, rampOk = false;

  // 1. Danger: a bigger head close by and coming our way.
  let worst = 0, away = [0, 0, 0];
  if (!s.armored) for (const o of m.snakes) {
    if (o === s || !o.alive || o.level <= s.level) continue;
    const d = arc(o.p, s.p), to = tangent(s.p, o.p), coming = dot(o.h, to);
    const range = (1.5 + s.r + o.r * 1.8 + o.speed * (coming > 0.5 ? 0.55 : 0.1)) * lerp(0.6, 1.1, b.skill);
    if (d > range || !m.sees(s, o.p)) continue;
    const w = 1 - d / range + 0.1; worst = Math.max(worst, w);
    const back = tangent(o.p, s.p); for (let k = 0; k < 3; k++) away[k] -= back[k] * w;
    // Right behind us: a sharp sidestep beats a straight run, because bigger snakes turn wider.
    if (coming > 0.7 && d < o.r * 3 + 3.5 && b.skill > 0.3) { const side = spin(back, s.p, b.seed % 2 ? 1.5 : -1.5); for (let k = 0; k < 3; k++) away[k] += side[k] * 1.4 * b.skill; }
  }
  if (worst > 0) {
    want = tangent(away, s.p); b.mode = 'flee'; rampOk = b.skill > 0.45;
    if (rampOk) for (const o of m.terrain) if (o.type === 'ramp') {   // a ramp entrance ahead is an escape
      const foot = along(o.c, o.u, -o.hx - 1); if (arc(foot, s.p) < 14 && dot(tangent(foot, s.p), want) > 0.6 && dot(o.u, want) > 0.5) { want = tangent(foot, s.p); break; }
    }
    b.next = Math.min(b.next, 0.2);
  }

  // 2. Hunt something clearly smaller; give up if it takes too long.
  if (!want) {
    if (b.mode === 'flee') b.mode = 'food';
    if (b.mode === 'hunt') {
      const o = b.target;
      if (!o.alive || o.armored || o.level > s.level * 0.85 || !m.sees(s, o.p) || b.chase > 2.2 + 3.5 * b.aggression) { b.ban.set(o.id, m.clock + 7); b.mode = 'food'; b.rest = rnd(1, 3.5) * (1.4 - b.aggression * 0.7); }
    }
    if (b.mode !== 'hunt' && b.rest <= 0) {
      let top = 0, pick = null;
      for (const o of m.snakes) {
        if (o === s || !o.alive || o.armored || o.level > s.level * 0.75 || (b.ban.get(o.id) || 0) > m.clock) continue;
        const d = arc(o.p, s.p); if (d > 32 || !m.sees(s, o.p)) continue;
        const val = Math.min(o.level, 40) / (d + 5); if (val > top) { top = val; pick = o; }
      }
      if (pick && rnd() < b.aggression * (1 - 0.75 * lazy(s))) { b.mode = 'hunt'; b.target = pick; b.chase = 0; } else b.rest = rnd(0.8, 2.2);
    }
    if (b.mode === 'hunt') {
      const o = b.target, d = arc(o.p, s.p), lead = along(o.p, o.h, Math.min(d * 0.55, 9) * lerp(0.4, 1, b.skill));
      let aim = d < 2.5 ? o.p : lead;
      o.at(o.len * 0.25, q); if (arc(q, s.p) < d * 0.6) aim = [q[0], q[1], q[2]];
      want = tangent(aim, s.p);
    }
  }

  // 3. Sharper rivals nibble the thin tail of a bigger snake whose head is far away.
  if (!want && b.seed % 100 < b.skill * 60) for (const o of m.snakes) {
    if (o === s || !o.alive || o.level <= s.level || o.armored || o.level < 8 || o.tail > 0 || arc(o.p, s.p) < 12 + o.r * 2) continue;
    o.at(o.len - o.rattle * 0.4, q); const d = arc(q, s.p);
    if (d < 6 + 9 * b.skill && m.sees(s, q)) { want = tangent(q, s.p); break; }
  }

  // 4. Otherwise, eat. Nothing in sight: wander.
  if (!want) { const f = bestFood(m, s); if (f) want = tangent(f, s.p); }
  if (!want) { b.drift = clamp(b.drift + rnd(-0.4, 0.4), -0.7, 0.7); want = spin(s.h, s.p, b.drift); }
  want = spin(want, s.p, rnd(-1, 1) * lerp(0.28, 0.04, b.skill));
  s.dir = steer(m, s, want, rampOk);
}

// The boss stalks, winds up, then charges in a nearly straight line, which leaves its tail open.
export function thinkBoss(m, s, dt) {
  const b = s.brain, me = m.player, d = arc(me.p, s.p), k = m.k;
  b.t -= dt;
  if (b.state === 'stalk' && b.t <= 0 && d < 24 && d > 8 + s.r + me.r && dot(s.h, tangent(me.p, s.p)) > 0.6 && me.alt < 2) { b.state = 'windup'; b.t = lerp(1.25, 0.95, k); m.emit('windup', { s }); }
  else if (b.state === 'windup' && b.t <= 0) { b.state = 'charge'; b.t = lerp(0.95, 1.25, k); m.emit('charge', { s }); }
  else if (b.state === 'charge' && b.t <= 0) { b.state = 'tired'; b.t = lerp(2.2, 1.6, k); }
  else if (b.state === 'tired' && b.t <= 0) { b.state = 'stalk'; b.t = lerp(3.2, 2, k); }
  // The aim locks for the last moment of the wind-up: the red strip stops following you, so step off it.
  const locked = b.state === 'windup' && b.t < lerp(0.6, 0.4, k);
  [s.boost, s.turnMul] = { stalk: [lerp(0.72, 0.88, k), 0.9], windup: [0.35, locked ? 0 : 0.8], charge: [lerp(1.4, 1.6, k), lerp(0.03, 0.1, k)], tired: [0.55, 0.6] }[b.state];
  const threat = me.level > s.level && !s.armored;
  if (threat) { b.state = 'stalk'; b.t = Math.max(b.t, 0.6); s.boost = lerp(1.08, 0.92, k); }   // outgrown: it runs, a little slower in late arenas where the fight already takes most of the clock
  if ((b.next -= dt) > 0) return;
  b.next = lerp(0.24, 0.09, k);
  let want;
  if (threat && d < 30) want = tangent(tangent(me.p, s.p).map(x => -x), s.p);           // outgrown: run and recover
  else {
    let aim = along(me.p, me.h, Math.min(d * 0.5, 10) * lerp(0.35, 0.95, k));
    if (d < 3) aim = me.p;
    me.at(me.len * 0.3, q); if (arc(q, s.p) < d * 0.6) aim = [q[0], q[1], q[2]];
    want = tangent(aim, s.p);
  }
  s.dir = b.state === 'charge' ? want : steer(m, s, want, false);
}
