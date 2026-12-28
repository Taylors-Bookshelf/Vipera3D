// Makes the puzzle dailies and writes vipera/js/dailydata.js.   node tools/make-dailies.mjs coil|burrow|maze [days]  →  part file
//                                                             node tools/make-dailies.mjs join                       →  dailydata.js
import fs from 'fs'; import { seeded } from '../vipera/js/sim.js'; import { beside, coil, burrow, maze } from '../vipera/js/puzzles.js';
const [kind, n = 10] = process.argv.slice(2), days = +n, here = new URL('.', import.meta.url).pathname.replaceAll('%20', ' '), part = k => here + 'part-' + k + '.json', out = [], t0 = Date.now();
const at = i => days > 1 ? i / (days - 1) : 0, range = k => [...Array(k).keys()], pick = (r, a) => a[Math.floor(r() * a.length)];

if (kind === 'coil') {
  const SIZE = [[5, 5, 1], [5, 6, 2], [6, 6, 2], [6, 6, 3], [6, 7, 2], [6, 7, 3], [6, 7, 4], [7, 7, 3], [7, 7, 4], [7, 8, 4]];
  for (let i = 0; i < days; i++) {
    const [w, h, rocksN] = SIZE[Math.min(9, Math.round(at(i) * 9))], N = w * h, found = [];
    for (let seed = 1 + i * 5000; seed < i * 5000 + 5000 && found.length < 6 && Date.now() - t0 < (i + 1) * 6000; seed++) {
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
      found.push({ work, seed, p: { w, h, rocks: [...rocks].sort((a, b) => a - b), eggs: marks.map(j => path[j]), sol: path } });
    }
    found.sort((a, b) => a.work - b.work); const f = found[Math.min(found.length - 1, Math.round(at(i) * (found.length - 1)))]; if (!f) { console.log('coil day', i + 1, 'NOTHING FOUND'); continue; }
    out.push(f.p); console.log('coil day', i + 1, w + 'x' + h, 'rocks', rocksN, 'eggs', f.p.eggs.length, 'search', f.work, 'from', found.length);
  }
}
if (kind === 'burrow') {
  // Many candidates over a few sizes, then a rising line through them by number of moves.
  const all = [];
  for (let seed = 1; Date.now() - t0 < 45000 && seed < 60000; seed++) {
    const r = seeded(seed * 131), [w, h, eggN, wallN] = pick(r, [[5, 6, 3, 7], [6, 6, 3, 9], [6, 7, 4, 11], [6, 8, 4, 13], [6, 8, 5, 12], [6, 8, 4, 15]]), N = w * h, g = { w, h }, walls = new Set(); while (walls.size < wallN + Math.floor(r() * 3)) walls.add(Math.floor(r() * N));
    const free = range(N).filter(c => !walls.has(c)), on = c => [0, 1, 2, 3].map(d => beside(g, c, d)).filter(x => x >= 0 && !walls.has(x)), seen = new Set([free[0]]), st = [free[0]]; while (st.length) for (const x of on(st.pop())) if (!seen.has(x)) { seen.add(x); st.push(x); } if (seen.size !== free.length) continue;
    const snake = [pick(r, free)]; for (let i = 0; i < 2; i++) { const o = on(snake[snake.length - 1]).filter(x => !snake.includes(x)); if (!o.length) break; snake.push(pick(r, o)); } if (snake.length < 3) continue;
    const s = new Set(snake); while (s.size < 4 + eggN) s.add(pick(r, free)); const rest = [...s].slice(3), p = { w, h, walls: [...walls].sort((a, b) => a - b), snake, eggs: rest.slice(0, eggN), exit: rest[eggN] }, a = burrow.solve(p, undefined, 60000);
    if (a && a.path.length >= 12 && a.seen > 60) all.push({ seed, par: a.path.length, dead: a.dead, seen: a.seen, score: a.path.length + Math.min(14, a.dead / a.seen * 90), p: { ...p, sol: a.path } });
  }
  const used = new Set(); for (let i = 0; i < days; i++) { const want = 15 + at(i) * 31, big = at(i) < 0.35 ? 0 : 1, f = all.filter(x => !used.has(x.seed) && (big ? x.p.h > 6 : x.p.h <= 7)).sort((a, b) => Math.abs(a.score - want) - Math.abs(b.score - want))[0]; used.add(f.seed); out.push(f.p); console.log('burrow day', i + 1, f.p.w + 'x' + f.p.h, 'moves', f.par, 'eggs', f.p.eggs.length, 'positions', f.seen, 'dead ends', f.dead); }
  console.log('from', all.length);
}
if (kind === 'maze') {
  const all = [];
  for (let seed = 1; Date.now() - t0 < 40000 && seed < 9000; seed++) {
    const r = seeded(seed * 997), [w, h, eggN] = pick(r, [[5, 7, 2], [6, 8, 3], [7, 9, 3], [7, 10, 3], [8, 10, 4]]), N = w * h, g = { w, h }, open = Array(N).fill(0), cut = (a, d) => { open[a] |= 1 << d; open[beside(g, a, d)] |= 1 << (d + 2) % 4; }, exit = w >> 1, start = (h - 1) * w + (w >> 1);
    const st = [start], u = new Set([start, exit]); while (st.length) { const k = st[st.length - 1], o = [0, 1, 2, 3].filter(d => beside(g, k, d) >= 0 && !u.has(beside(g, k, d))); if (!o.length) { st.pop(); continue; } const d = pick(r, o), x = beside(g, k, d); cut(k, d); u.add(x); st.push(x); }
    const deg = c => [0, 1, 2, 3].filter(d => open[c] >> d & 1).length; for (let k = 0; k < N; k++) if (k !== exit && deg(k) < 2) { const o = [0, 1, 2, 3].filter(d => { const x = beside(g, k, d); return x >= 0 && x !== exit && !(open[k] >> d & 1); }); if (o.length) cut(k, pick(r, o)); }
    cut(exit, 1);                                            // the gate opens onto the cell below it, and nothing else
    if (range(N).some(k => k !== exit && [0, 1, 2, 3].filter(d => open[k] >> d & 1 && beside(g, k, d) !== exit).length < 2)) continue;     // never a dead end, even while the gate is shut
    const eggs = []; for (let t = 0; t < 400 && eggs.length < eggN; t++) { const e = Math.floor(r() * N); if (e !== start && e !== exit && e !== exit + w && eggs.every(x => Math.abs(x % w - e % w) + Math.abs(Math.floor(x / w) - Math.floor(e / w)) > 2)) eggs.push(e); } if (eggs.length < eggN) continue;
    const p = { w, h, open, start, exit, eggs }, a = maze.solve(p), b = maze.solve(p, undefined, undefined, undefined, true); if (!a || !b || a.turns < 5) continue;
    all.push({ seed, a, b, p: { ...p, par: a.turns, sol: a.cells } });
  }
  const used = new Set(); for (let i = 0; i < days; i++) { const want = 7 + at(i) * 14, rows = [7, 8, 8, 9, 9, 9, 10, 10, 10, 10][Math.min(9, Math.round(at(i) * 9))], f = all.filter(x => !used.has(x.seed) && x.p.h === rows && x.b.turns - x.a.turns >= (i ? 2 : 0)).sort((a, b) => Math.abs(a.a.turns - want) * 3 - (a.b.turns - a.a.turns) - Math.abs(b.a.turns - want) * 3 + (b.b.turns - b.a.turns))[0]; used.add(f.seed); out.push(f.p); console.log('maze day', i + 1, f.p.w + 'x' + f.p.h, 'fewest turns', f.a.turns, 'shortest way takes', f.b.turns, 'turns'); }
  console.log('from', all.length);
}
if (kind === 'join') {
  const all = ['coil', 'burrow', 'maze'].map(k => [k, JSON.parse(fs.readFileSync(part(k)))]);
  fs.writeFileSync(here + '../vipera/js/dailydata.js', '// Ready-made dailies, one per day in order. Made by tools/make-dailies.mjs, checked by tests/dailies.mjs. To pull a bad one,\n// swap its line for another. The Run needs no data: its track comes from the day number (run.js).\n' + all.map(([k, a]) => 'export const ' + k.toUpperCase() + ' = [\n' + a.map(p => '  ' + JSON.stringify(p).replace(/"(\w+)":/g, '$1:') + ',\n').join('') + '];\n').join(''));
} else fs.writeFileSync(part(kind), JSON.stringify(out));
console.log(kind, 'took', Date.now() - t0, 'ms');
