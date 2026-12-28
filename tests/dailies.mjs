// Proves every daily, with checks written separately from the code that made them.   node tests/dailies.mjs [part/parts]
import { COIL, BURROW, MAZE, FIRST, WEEKS, puzzle, stock } from '../vipera/js/dailydata.js'; import { coil, burrow, maze, beside, heading } from '../vipera/js/puzzles.js'; import * as run from '../vipera/js/run.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } }, row = (...a) => { if (process.env.SHOW) console.log(...a); }, [part, parts] = (process.argv[2] || '1/1').split('/').map(Number), mine = d => d % parts === part - 1;
await stock(); const SPAN = WEEKS * 7, days = []; for (let d = 1; d <= FIRST + SPAN; d++) days.push(d); for (let d = FIRST + SPAN + 1; d <= FIRST + SPAN * 4; d += 37) days.push(d);        // every day of the first two years, then samples of the mirrored ones
if (part === 1) for (const k of ['coil', 'burrow', 'maze']) { const a = days.slice(0, FIRST + SPAN).map(d => JSON.stringify(puzzle(k, d))); ok(new Set(a).size === a.length, k + ': no two days alike'); ok(puzzle(k, 9999), k + ': still there in 27 years'); }
const each = (k, f) => { for (const d of days) if (mine(d)) f(puzzle(k, d), d - 1); };

each('coil', (p, i) => {
  const day = 'Coil ' + (i + 1); let path = [p.eggs[0]]; for (const c of p.sol.slice(1)) path = coil.put(p, path, c); ok(path.length === p.sol.length && coil.won(p, path), day + ': answer plays through');
  // Count answers again with a plain search that only knows the rules (bitmasks, connected-remainder check).
  const N = p.w * p.h, near = Array.from({ length: N }, (_, c) => p.rocks.includes(c) ? [] : [0, 1, 2, 3].map(d => beside(p, c, d)).filter(x => x >= 0 && !p.rocks.includes(x))), used = new Uint8Array(N), num = new Map(p.eggs.map((c, j) => [c, j])), full = coil.size(p); let hits = 0, work = 0;
  const reach = (c, left) => { const seen = new Uint8Array(N), st = [c]; seen[c] = 1; let k = 0; while (st.length) for (const x of near[st.pop()]) if (!used[x] && !seen[x]) { seen[x] = 1; k++; st.push(x); } return k === left; };
  const go = (c, next, len) => { if (hits > 1 || ++work > 3e6) return; if (len === full) { hits += next === p.eggs.length; return; } for (const x of near[c]) if (!used[x]) { const e = num.get(x); if (e !== undefined && (e !== next || e === p.eggs.length - 1 && len < full - 1)) continue; used[x] = 1; if (reach(x, full - len - 1)) go(x, e === undefined ? next : next + 1, len + 1); used[x] = 0; } };
  used[p.eggs[0]] = 1; go(p.eggs[0], 1, 1); ok(hits === 1 && work <= 3e6, `${day}: exactly one answer (found ${hits}, ${work} tries)`);
  ok(coil.put(p, coil.put(p, [p.eggs[0]], p.sol[1]), p.eggs[0]).length === 2, day + ': no going back');
  const half = p.sol.slice(0, p.sol.length >> 1); for (const c of half.slice(0, -2)) ok(coil.put(p, half, c) === half, day + ': brushing against the body changes nothing');
});
each('burrow', (p, i) => {
  const day = 'Burrow ' + (i + 1); let s = burrow.start(p); for (const d of p.sol) { s = s && burrow.step(p, s, d); } ok(s && burrow.won(p, s), day + ': answer plays through');
  ok(new Set([...p.walls, ...p.snake, ...p.eggs, p.exit]).size === p.walls.length + p.snake.length + p.eggs.length + 1, day + ': nothing sits on anything else');
  // Breadth-first again, own rules: no wall, no body cell at all (tail end included), exit only when full.
  let edge = [[p.snake, 0]], seen = new Set([p.snake + '|0']), depth = 0, best = 0, tailStep = 0; const parent = new Map(), wins = new Set(), all = new Map([[p.snake + '|0', []]]);
  while (edge.length) { const next = []; depth++; for (const [b, got] of edge) for (let d = 0; d < 4; d++) { const x = beside(p, b[0], d); if (x < 0 || p.walls.includes(x)) continue; if (b.includes(x)) { if (x === b[b.length - 1]) { tailStep++; ok(burrow.to(p, { body: b, got }, d) === -1, day + ': stepping onto the tail end is refused'); } continue; } if (x === p.exit) { if (got === (1 << p.eggs.length) - 1) { best ||= depth; wins.add(b + '|' + got); } continue; } const e = p.eggs.indexOf(x), eat = e >= 0 && !(got >> e & 1), nb = [x, ...b.slice(0, eat ? undefined : -1)], ng = eat ? got | 1 << e : got, k = nb + '|' + ng; (parent.get(k) || parent.set(k, []).get(k)).push(b + '|' + got); if (!seen.has(k)) { seen.add(k); next.push([nb, ng]); } } edge = next; }
  ok(best === p.sol.length, `${day}: fewest moves is ${best}, stored ${p.sol.length}`);
  const alive = new Set(wins), st = [...wins]; while (st.length) for (const k of parent.get(st.pop()) || []) if (!alive.has(k)) { alive.add(k); st.push(k); } row(`${day}: ${best} moves, ${seen.size} positions, ${Math.round(100 - alive.size / seen.size * 100)}% of them lost causes, tail-end steps refused ${tailStep}`);
});
each('maze', (p, i) => {
  const day = 'Maze ' + (i + 1); for (let c = 0; c < p.w * p.h; c++) for (let d = 0; d < 4; d++) if (p.open[c] >> d & 1) { const x = beside(p, c, d); ok(x >= 0 && p.open[x] >> (d + 2) % 4 & 1, day + ': paths open both ways'); }
  // Walk the best way: every step is allowed, the turns add up, it ends at the gate, and all the eggs are eaten on the way.
  const best = maze.solve(p), w = best.cells; let got = 0, d0 = -1, turns = 0; for (let k = 1; k < w.length; k++) { const d = heading(p, w[k - 1], w[k]); ok(maze.ways(p, w[k - 1], d0, got).includes(d), day + ': the way is open'); if (d0 >= 0 && d !== d0) turns++; d0 = d; const g = p.eggs.indexOf(w[k]); if (g >= 0) got |= 1 << g; } ok(w.at(-1) === p.exit && got === maze.all(p) && turns === best.turns && (!p.par || p.par === turns), day + ': the best way gets every egg, leaves, and has the turns it says');
  ok(new Set([p.start, p.exit, ...p.eggs]).size === p.eggs.length + 2 && turns >= 5, `${day}: worth doing (${turns})`);
  // A wrong way can leave you stuck, but every square can be reached, the best way is never blocked, and there's always a way to go wrong.
  const key = (c, d, m) => (c * 5 + d + 1) * 64 + m, seen = new Set([p.start]); let few = Infinity; for (const c of seen) for (let d = 0; d < 4; d++) if (p.open[c] >> d & 1) seen.add(beside(p, c, d)); ok(seen.size === p.open.filter(o => o).length && seen.size === p.w * p.h, `${day}: every square can be reached`);
  const ends = p.open.filter((o, c) => c !== p.exit && [0, 1, 2, 3].filter(d => o >> d & 1).length === 1).length; ok(ends >= 2, `${day}: has dead ends (${ends})`);
  // Fewest turns again, counted another way: spread out one turn at a time, sliding as far as you like in between.
  { let edge = [[p.start, -1, 0]]; const done = new Set(); for (let t = 0; edge.length && few === Infinity; t++) { const next = []; for (const [c0, h, m0] of edge) for (const e of maze.ways(p, c0, h, m0)) { if (e === h) continue; let c = c0, m = m0; while (maze.open(p, c, e, m)) { c = beside(p, c, e); const g = p.eggs.indexOf(c); if (g >= 0) m |= 1 << g; if (c === p.exit) { few = Math.min(few, t); break; } const k = key(c, e, m); if (!done.has(k)) { done.add(k); next.push([c, e, m]); } } } edge = next; } } ok(few === turns, `${day}: fewest turns is ${few}, not ${turns}`); row(`${day}: ${turns} turns, ${best.steps} squares`);
});
for (let day = 1; day <= 1200; day++) { if (!mine(day)) continue;
  const T = run.track(day), a = run.driver(T), b = run.driver(T, 0.4, day), c = run.replay(T, a.steer); ok(a.done && a.bumps.length === 0, `Run ${day}: the clear line touches nothing (${a.bumps.length} bumps)`); ok(c.ms === a.ms && c.x === a.x && c.food.size === a.food.size, `Run ${day}: ghost repeats the run exactly`);
  // Every bug the snake's mouth passes over is eaten.
  { const s = run.newRun(), closest = T.food.map(() => 9); while (!s.done) { const L = T.line, k = Math.max(0, L.findIndex(q => q[0] > s.z + 1.5)), B = L[k], A = L[k - 1] || [B[0] - 17, 0]; run.step(T, s, A[1] + (B[1] - A[1]) * Math.max(0, Math.min(1, (s.z + 2 - A[0]) / (B[0] - A[0])))); s.events.length = 0; T.food.forEach((f, i) => { const q = Math.hypot(f.z - s.z, (f.x - s.x) * run.WIDE); if (q < closest[i]) closest[i] = q; }); } ok(closest.every((q, i) => q > 1.4 || s.food.has(i)), `Run ${day}: no bug is passed over uneaten`); }
  const code = run.encode({ kind: 'run', day, name: 'Jo', skin: 'emerald', steer: b.steer }), d = run.decode('https://x.y/#' + code + ' hi'); ok(d && d.ms === b.ms && d.name === 'Jo', `Run ${day}: link carries the ghost`); ok(T.rocks.length > 30 && T.food.length > 60, `Run ${day}: enough on the track`);
  row(`Run ${day}: world ${T.world}, ${T.rocks.length} obstacles, level ${run.levelOf(day).toFixed(2)}, clean ${(a.ms / 1000).toFixed(3)} s (${(a.top / 120).toFixed(1)} s flat out), sloppy ${(b.ms / 1000).toFixed(3)} s with ${b.bumps.length} bumps, link ${code.length} letters`);
}
ok(run.decode('V1.run.3.a.emerald.AAAA')?.old, 'an old race is recognised'); ok(run.decode('V1.maze.3.a.41230.34')?.old, 'a maze from when time was the score is recognised');
{ const m = run.decode(run.encode({ kind: 'maze', day: 3, name: 'Jo', ms: 41230, moves: 12, restarts: 3 })); ok(m && !m.old && m.moves === 12 && m.restarts === 3 && m.ms === 41230, 'maze link'); ok(run.decode('V1.coil.3.Jo.41230.40')?.restarts === 0, 'a link from before restarts were counted'); }
const c = run.decode(run.encode({ kind: 'coil', day: 3, name: 'Zoë <b>x', ms: 41230, moves: 40 })); ok(c.ms === 41230 && c.name === 'Zoë bx', 'puzzle link'); for (const t of ['', 'V2.run.3.a.emerald.AAAA', 'V1.run.0.a.b.c', '<script>', 'V1.coil.2.x.0.0']) ok(run.decode(t) === null, 'junk code refused: ' + t);
console.log(bad ? bad + ' FAILED of ' + n : 'All ' + n + ' checks pass'); process.exit(bad ? 1 : 0);
