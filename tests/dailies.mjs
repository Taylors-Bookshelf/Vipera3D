// Proves every ready-made daily, with checks written separately from the code that made them.   node tests/dailies.mjs
import { COIL, BURROW, MAZE } from '../vipera/js/dailydata.js'; import { coil, burrow, maze, beside } from '../vipera/js/puzzles.js'; import * as run from '../vipera/js/run.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } }, row = (...a) => console.log(...a);
for (const [k, a] of Object.entries({ COIL, BURROW, MAZE })) ok(a.length >= 10 && new Set(a.map(x => JSON.stringify(x))).size === a.length, k + ': ten different days');

COIL.forEach((p, i) => {
  const day = 'Coil ' + (i + 1); let path = [p.eggs[0]]; for (const c of p.sol.slice(1)) path = coil.put(p, path, c); ok(path.length === p.sol.length && coil.won(p, path), day + ': answer plays through');
  // Count answers again with a plain search that only knows the rules (bitmasks, connected-remainder check).
  const N = p.w * p.h, near = Array.from({ length: N }, (_, c) => p.rocks.includes(c) ? [] : [0, 1, 2, 3].map(d => beside(p, c, d)).filter(x => x >= 0 && !p.rocks.includes(x))), used = new Uint8Array(N), num = new Map(p.eggs.map((c, j) => [c, j])), full = coil.size(p); let hits = 0, work = 0;
  const reach = (c, left) => { const seen = new Uint8Array(N), st = [c]; seen[c] = 1; let k = 0; while (st.length) for (const x of near[st.pop()]) if (!used[x] && !seen[x]) { seen[x] = 1; k++; st.push(x); } return k === left; };
  const go = (c, next, len) => { if (hits > 1 || ++work > 3e6) return; if (len === full) { hits += next === p.eggs.length; return; } for (const x of near[c]) if (!used[x]) { const e = num.get(x); if (e !== undefined && (e !== next || e === p.eggs.length - 1 && len < full - 1)) continue; used[x] = 1; if (reach(x, full - len - 1)) go(x, e === undefined ? next : next + 1, len + 1); used[x] = 0; } };
  used[p.eggs[0]] = 1; go(p.eggs[0], 1, 1); ok(hits === 1 && work <= 3e6, `${day}: exactly one answer (found ${hits}, ${work} tries)`);
  let q = [p.eggs[0]]; const back = coil.put(p, coil.put(p, q, p.sol[1]), p.eggs[0]); ok(back.length === 1, day + ': can wind back to the egg');
});
BURROW.forEach((p, i) => {
  const day = 'Burrow ' + (i + 1); let s = burrow.start(p); for (const d of p.sol) { s = s && burrow.step(p, s, d); } ok(s && burrow.won(p, s), day + ': answer plays through');
  ok(new Set([...p.walls, ...p.snake, ...p.eggs, p.exit]).size === p.walls.length + p.snake.length + p.eggs.length + 1, day + ': nothing sits on anything else');
  // Breadth-first again, own rules: no wall, no body cell at all (tail end included), exit only when full.
  let edge = [[p.snake, 0]], seen = new Set([p.snake + '|0']), depth = 0, best = 0, tailStep = 0; const parent = new Map(), wins = new Set(), all = new Map([[p.snake + '|0', []]]);
  while (edge.length) { const next = []; depth++; for (const [b, got] of edge) for (let d = 0; d < 4; d++) { const x = beside(p, b[0], d); if (x < 0 || p.walls.includes(x)) continue; if (b.includes(x)) { if (x === b[b.length - 1]) { tailStep++; ok(burrow.to(p, { body: b, got }, d) === -1, day + ': stepping onto the tail end is refused'); } continue; } if (x === p.exit) { if (got === (1 << p.eggs.length) - 1) { best ||= depth; wins.add(b + '|' + got); } continue; } const e = p.eggs.indexOf(x), eat = e >= 0 && !(got >> e & 1), nb = [x, ...b.slice(0, eat ? undefined : -1)], ng = eat ? got | 1 << e : got, k = nb + '|' + ng; (parent.get(k) || parent.set(k, []).get(k)).push(b + '|' + got); if (!seen.has(k)) { seen.add(k); next.push([nb, ng]); } } edge = next; }
  ok(best === p.sol.length, `${day}: fewest moves is ${best}, stored ${p.sol.length}`);
  const alive = new Set(wins), st = [...wins]; while (st.length) for (const k of parent.get(st.pop()) || []) if (!alive.has(k)) { alive.add(k); st.push(k); } row(`${day}: ${best} moves, ${seen.size} positions, ${Math.round(100 - alive.size / seen.size * 100)}% of them lost causes, tail-end steps refused ${tailStep}`);
});
MAZE.forEach((p, i) => {
  const day = 'Maze ' + (i + 1); for (let c = 0; c < p.w * p.h; c++) for (let d = 0; d < 4; d++) if (p.open[c] >> d & 1) { const x = beside(p, c, d); ok(x >= 0 && p.open[x] >> (d + 2) % 4 & 1, day + ': paths open both ways'); }
  let turns = 0, d0 = -1, got = 0; for (let j = 1; j < p.sol.length; j++) { const d = [0, 1, 2, 3].find(d => beside(p, p.sol[j - 1], d) === p.sol[j]); ok(maze.ways(p, p.sol[j - 1], d0, got).includes(d), day + ': answer obeys the rules'); if (d0 >= 0 && d !== d0) turns++; d0 = d; const e = p.eggs.indexOf(p.sol[j]); if (e >= 0) got |= 1 << e; } ok(turns === p.par && p.sol.at(-1) === p.exit && got === maze.all(p), day + ': answer matches the target');
  // From every place you can get to, in any order, the gate can still be reached: nobody can get stuck.
  const key = (c, d, m) => c + ',' + d + ',' + m, seen = new Set([key(p.start, -1, 0)]), q = [[p.start, -1, 0]], from = new Map(), won = []; let traps = 0;
  for (let j = 0; j < q.length; j++) { const [c, d, m] = q[j], w = maze.ways(p, c, d, m); if (c === p.exit) { won.push(key(c, d, m)); continue; } if (!w.length) traps++; for (const e of w) { const x = beside(p, c, e), g = p.eggs.indexOf(x), k = key(x, e, g >= 0 ? m | 1 << g : m); (from.get(k) || from.set(k, []).get(k)).push(key(c, d, m)); if (!seen.has(k)) { seen.add(k); q.push([x, e, g >= 0 ? m | 1 << g : m]); } } }
  const live = new Set(won), st = [...won]; while (st.length) for (const k of from.get(st.pop()) || []) if (!live.has(k)) { live.add(k); st.push(k); } ok(!traps && live.size === seen.size, `${day}: no traps (${traps}, ${seen.size - live.size} dead states)`);
});
for (let day = 1; day <= 10; day++) {
  const T = run.track(day), a = run.driver(T), b = run.driver(T, 0.4, day), c = run.replay(T, a.steer); ok(a.done && a.bumps.length === 0, `Run ${day}: the clear line touches nothing (${a.bumps.length} bumps)`); ok(c.ms === a.ms && c.x === a.x && c.food.size === a.food.size, `Run ${day}: ghost repeats the run exactly`);
  const code = run.encode({ kind: 'run', day, name: 'Jo', skin: 'emerald', steer: b.steer }), d = run.decode('https://x.y/#' + code + ' hi'); ok(d && d.ms === b.ms && d.name === 'Jo', `Run ${day}: link carries the ghost`); ok(T.rocks.length > 30 && T.food.length > 60, `Run ${day}: enough on the track`);
  row(`Run ${day}: world ${T.world}, ${T.rocks.length} obstacles, clean ${(a.ms / 1000).toFixed(3)} s (${(a.top / 120).toFixed(1)} s flat out), sloppy ${(b.ms / 1000).toFixed(3)} s with ${b.bumps.length} bumps, link ${code.length} letters`);
}
const c = run.decode(run.encode({ kind: 'coil', day: 3, name: 'Zoë <b>x', ms: 41230, moves: 40 })); ok(c.ms === 41230 && c.name === 'Zoë bx', 'puzzle link'); for (const t of ['', 'V1.run.3.a.emerald.AAAA', 'V1.run.0.a.b.c', '<script>', 'V1.coil.2.x.0.0']) ok(run.decode(t) === null, 'junk code refused: ' + t);
console.log(bad ? bad + ' FAILED of ' + n : 'All ' + n + ' checks pass'); process.exit(bad ? 1 : 0);
