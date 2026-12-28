// Makes the bank of dailies in vipera/js/bank.js: 104 weeks, each running from an easy Monday to a tough Sunday.
// Every puzzle is solved here before it's kept, and solved again, by separate code, in tests/dailies.mjs.
//   node tools/make-dailies.mjs coil <weekday 0-6> <seconds> <folder>      one difficulty of Coil
//   node tools/make-dailies.mjs burrow|maze <part 1-8> <seconds> <folder>  a pile of candidates
//   node tools/make-dailies.mjs join <folder>                              sorts everything into weeks and writes bank.js
import fs from 'fs'; import { seeded } from '../vipera/js/sim.js'; import { beside, burrow, maze } from '../vipera/js/puzzles.js'; import { WEEKS, write } from '../vipera/js/dailydata.js';
const [kind, a1, a2, a3] = process.argv.slice(2), dir = kind === 'join' ? a1 : a3, t0 = Date.now(), late = () => Date.now() - t0 > a2 * 1000;
const range = k => [...Array(k).keys()], pick = (r, a) => a[Math.floor(r() * a.length)], keep = (name, all) => { fs.writeFileSync(`${dir}/${name}.json`, JSON.stringify(all)); console.log(name, all.length, 'in', Math.round((Date.now() - t0) / 1000), 's'); };

// Dead ends for a maze: walls off side passages that the best way doesn't use, so the fewest turns stay the same but a wrong way
// can leave you stuck. Everything can still be reached, and there's always more than one way to start wrong.
export function deadEnds(p, seed) {
  const N = p.w * p.h, best = maze.solve(p), key = (a, b) => Math.min(a, b) * N + Math.max(a, b), used = new Set(best.cells.slice(1).map((c, i) => key(best.cells[i], c))), want = Math.round(N / 11), deg = (o, c) => [0, 1, 2, 3].filter(d => o[c] >> d & 1).length;
  const whole = o => { const seen = new Set([p.start]); for (const c of seen) for (let d = 0; d < 4; d++) if (o[c] >> d & 1) seen.add(beside(p, c, d)); return seen.size; }, all = whole(p.open); let top = null;
  for (let t = 0; t < 40; t++) {
    const r = seeded(seed * 41 + t), open = [...p.open], sides = range(N).flatMap(c => [0, 1].filter(d => open[c] >> d & 1).map(d => [r(), c, d])).sort((a, b) => a[0] - b[0]); let ends = 0;
    for (const [, c, d] of sides) { if (ends >= want) break; const x = beside(p, c, d); if (used.has(key(c, x)) || c === p.exit || x === p.exit || deg(open, c) > 2 && deg(open, x) > 2 || deg(open, c) < 2 || deg(open, x) < 2) continue; const was = [open[c], open[x]]; open[c] &= ~(1 << d); open[x] &= ~(1 << (d + 2) % 4); if (whole(open) < all) [open[c], open[x]] = was; else ends += [c, x].filter(k => deg(open, k) === 1).length; }
    const q = { ...p, open }, b = maze.solve(q, undefined, undefined, undefined, true), score = ends + (b.turns > best.turns ? 4 : 0); if (!top || score > top.score) top = { score, open };
  }
  return { ...p, open: top.open };
}

if (kind === 'coil') {
  const SIZES = [[[5, 5, 1], [5, 6, 2]], [[5, 6, 2], [6, 6, 2]], [[6, 6, 2], [6, 6, 3]], [[6, 6, 3], [6, 7, 2]], [[6, 7, 3], [6, 7, 4]], [[6, 7, 2], [7, 7, 3]], [[7, 7, 4], [7, 8, 4]]][+a1], all = [];
  for (let seed = 1 + a1 * 1e6; !late() && all.length < WEEKS * 1.5; seed++) {
      const [w, h, rocksN] = SIZES[seed % 2], N = w * h;
      const r = seeded(seed * 77), rocks = new Set(); while (rocks.size < rocksN) rocks.add(Math.floor(r() * N));
      const g = { w, h }, free = N - rocks.size, near = range(N).map(c => rocks.has(c) ? [] : [0, 1, 2, 3].map(d => beside(g, c, d)).filter(x => x >= 0 && !rocks.has(x)));
      let path = null;
      for (let t = 0; t < 120 && !path; t++) { let c; do c = Math.floor(r() * N); while (rocks.has(c)); const p = [c], u = new Set(p); for (;;) { const o = near[c].filter(x => !u.has(x)); if (!o.length) break; const deg = x => near[x].filter(y => !u.has(y)).length + r() * 0.9; c = o.map(x => [deg(x), x]).sort((a, b) => a[0] - b[0])[0][1]; p.push(c); u.add(c); } if (p.length === free) path = p; }
      if (!path) continue;
      // Count complete answers (stopping at two), cutting off boards that have split apart.
      let work = 0; const count = eggs => {
        const num = new Map(eggs.map((c, j) => [c, j])), last = eggs[eggs.length - 1], u = new Uint8Array(N); let hits = 0; work = 0;
        const fine = (c, left) => { const st = [c], s = new Set(st); let k = 0; while (st.length) for (const x of near[st.pop()]) if (!u[x] && !s.has(x)) { s.add(x); st.push(x); k++; } if (k !== left) return false; let ends = 0; for (let x = 0; x < N; x++) if (!u[x] && !rocks.has(x) && x !== c) { const d = near[x].filter(y => !u[y] || y === c).length; if (!d || d === 1 && x !== last && ++ends > 0) return false; } return true; };
        const go = (c, next, left) => { if (hits > 1 || ++work > 120000) return; if (!left) { hits++; return; } for (const x of near[c]) if (!u[x]) { const e = num.get(x); if (e !== undefined && (e !== next || e === eggs.length - 1 && left > 1)) continue; u[x] = 1; if (fine(x, left - 1)) go(x, e === undefined ? next : next + 1, left - 1); u[x] = 0; } };
        u[eggs[0]] = 1; go(eggs[0], 1, free - 1); return work > 120000 ? 9 : hits;
      };
      const marks = [0, free - 1]; let n = 0;
      for (let k = 0; k < 9; k++) { n = count(marks.map(j => path[j])); if (n === 1) break; let gap = 0, g = 0; for (let j = 1; j < marks.length; j++) if (marks[j] - marks[j - 1] > gap) { gap = marks[j] - marks[j - 1]; g = j; } marks.splice(g, 0, marks[g - 1] + Math.round(gap * (0.35 + 0.3 * r()))); }
      if (n !== 1 || marks.length < 5 || marks.length > 9) continue;
      all.push({ score: work, p: { w, h, rocks: [...rocks].sort((a, b) => a - b), eggs: marks.map(j => path[j]), sol: path } });
  }
  keep('coil-' + a1, all);
}
if (kind === 'burrow') {
  const all = [];
  for (let seed = a1 * 1e6; !late(); seed++) {
    const r = seeded(seed * 131), [w, h, eggN, wallN] = pick(r, [[5, 6, 3, 7], [6, 6, 3, 9], [6, 7, 4, 11], [6, 8, 4, 13], [6, 8, 5, 12], [6, 8, 4, 15]]), N = w * h, g = { w, h }, walls = new Set(); while (walls.size < wallN + Math.floor(r() * 3)) walls.add(Math.floor(r() * N));
    const free = range(N).filter(c => !walls.has(c)), on = c => [0, 1, 2, 3].map(d => beside(g, c, d)).filter(x => x >= 0 && !walls.has(x)), seen = new Set([free[0]]), st = [free[0]]; while (st.length) for (const x of on(st.pop())) if (!seen.has(x)) { seen.add(x); st.push(x); } if (seen.size !== free.length) continue;
    const snake = [pick(r, free)]; for (let i = 0; i < 2; i++) { const o = on(snake[snake.length - 1]).filter(x => !snake.includes(x)); if (!o.length) break; snake.push(pick(r, o)); } if (snake.length < 3) continue;
    const s = new Set(snake); while (s.size < 4 + eggN) s.add(pick(r, free)); const rest = [...s].slice(3), p = { w, h, walls: [...walls].sort((a, b) => a - b), snake, eggs: rest.slice(0, eggN), exit: rest[eggN] }, a = burrow.solve(p, undefined, 60000);
    if (a && a.path.length >= 10 && a.seen > 50) all.push({ score: a.path.length + Math.min(14, a.dead / a.seen * 90), p: { ...p, sol: a.path } });
  }
  keep('burrow-' + a1, all);
}
if (kind === 'maze') {
  const all = [];
  for (let seed = a1 * 1e6; !late(); seed++) {
    const r = seeded(seed * 997), [w, h, eggN] = pick(r, [[5, 7, 2], [6, 8, 3], [7, 9, 3], [7, 10, 3], [8, 10, 4]]), N = w * h, g = { w, h }, open = Array(N).fill(0), cut = (a, d) => { open[a] |= 1 << d; open[beside(g, a, d)] |= 1 << (d + 2) % 4; }, exit = w >> 1, start = (h - 1) * w + (w >> 1);
    const st = [start], u = new Set([start, exit]); while (st.length) { const k = st[st.length - 1], o = [0, 1, 2, 3].filter(d => beside(g, k, d) >= 0 && !u.has(beside(g, k, d))); if (!o.length) { st.pop(); continue; } const d = pick(r, o), x = beside(g, k, d); cut(k, d); u.add(x); st.push(x); }
    const deg = c => [0, 1, 2, 3].filter(d => open[c] >> d & 1).length; for (let k = 0; k < N; k++) if (k !== exit && deg(k) < 2) { const o = [0, 1, 2, 3].filter(d => { const x = beside(g, k, d); return x >= 0 && x !== exit && !(open[k] >> d & 1); }); if (o.length) cut(k, pick(r, o)); }
    cut(exit, 1);                                            // the gate opens onto the cell below it, and nothing else
    if (range(N).some(k => k !== exit && [0, 1, 2, 3].filter(d => open[k] >> d & 1 && beside(g, k, d) !== exit).length < 2)) continue;     // no dead ends yet: deadEnds puts them where they do the most harm
    const eggs = []; for (let t = 0; t < 400 && eggs.length < eggN; t++) { const e = Math.floor(r() * N); if (e !== start && e !== exit && e !== exit + w && eggs.every(x => Math.abs(x % w - e % w) + Math.abs(Math.floor(x / w) - Math.floor(e / w)) > 2)) eggs.push(e); } if (eggs.length < eggN) continue;
    const p = { w, h, open, start, exit, eggs }, a = maze.solve(p), b = maze.solve(p, undefined, undefined, undefined, true); if (!a || !b || a.turns < 5) continue;
    if (b.turns - a.turns < 1) continue;                     // the shortest way shouldn't also be the obvious one
    all.push({ score: b.steps, p: deadEnds(p, seed) });
  }
  keep('maze-' + a1, all);
}
if (kind === 'join') {
  const load = k => fs.readdirSync(dir).filter(f => f.startsWith(k + '-')).sort().flatMap(f => JSON.parse(fs.readFileSync(`${dir}/${f}`)).map(x => ({ ...x, day: +f.match(/\d/)[0] }))), r = seeded(2027), days = WEEKS * 7;
  const mixed = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, weeks = bands => range(days).map(i => bands[i % 7][Math.floor(i / 7)].p);
  const coil = range(7).map(d => { const a = load('coil').filter(x => x.day === d); if (a.length < WEEKS) throw Error(`coil ${d}: only ${a.length}`); return mixed(a.sort((x, y) => x.score - y.score).slice(-WEEKS)); });
  // Piles are sorted by difficulty and cut into seven bands, leaving the very easiest and hardest out.
  const banded = k => { const a = load(k).sort((x, y) => x.score - y.score), n = Math.floor(a.length * 0.94 / 7), from = Math.floor(a.length * 0.03); if (n < WEEKS) throw Error(`${k}: only ${a.length}`); return range(7).map(d => { const b = mixed(a.slice(from + d * n, from + (d + 1) * n)).slice(0, WEEKS); console.log(k, 'weekday', d + 1, 'difficulty', Math.round(Math.min(...b.map(x => x.score))), 'to', Math.round(Math.max(...b.map(x => x.score)))); return b; }); };
  const all = { COIL: weeks(coil), BURROW: weeks(banded('burrow')), MAZE: weeks(banded('maze')) };
  fs.writeFileSync(new URL('../vipera/js/bank.js', import.meta.url), '// ' + days + ' days of Coil, Burrow and Maze, packed one per line. Made by tools/make-dailies.mjs, read by dailydata.js, proven by tests/dailies.mjs.\n' + Object.entries(all).map(([k, a]) => `export const ${k} = \`\n${a.map(p => write[k.toLowerCase()](p)).join('\n')}\`;\n`).join(''));
}
