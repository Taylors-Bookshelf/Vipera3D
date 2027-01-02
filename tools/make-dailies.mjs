// Makes the bank of dailies in vipera/js/bank.js: 104 weeks, each running from an easy Monday to a tough Sunday.
// Every puzzle is solved here before it's kept, and solved again, by separate code, in tests/dailies.mjs.
//   node tools/make-dailies.mjs coil <weekday 0-6> <seconds> <folder>      one difficulty of Coil
//   node tools/make-dailies.mjs burrow <part 1-8> <seconds> <folder>       a pile of candidates
//   node tools/make-dailies.mjs join <folder>                              sorts everything into weeks and writes bank.js
import fs from 'fs'; import { seeded } from '../vipera/js/sim.js'; import { beside, burrow } from '../vipera/js/puzzles.js'; import { WEEKS, write } from '../vipera/js/dailydata.js';
const [kind, a1, a2, a3] = process.argv.slice(2), dir = kind === 'join' ? a1 : a3, t0 = Date.now(), late = () => Date.now() - t0 > a2 * 1000;
const range = k => [...Array(k).keys()], pick = (r, a) => a[Math.floor(r() * a.length)], keep = (name, all) => { fs.writeFileSync(`${dir}/${name}.json`, JSON.stringify(all)); console.log(name, all.length, 'in', Math.round((Date.now() - t0) / 1000), 's'); };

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
if (kind === 'join') {
  const load = k => fs.readdirSync(dir).filter(f => f.startsWith(k + '-')).sort().flatMap(f => JSON.parse(fs.readFileSync(`${dir}/${f}`)).map(x => ({ ...x, day: +f.match(/\d/)[0] }))), r = seeded(2027), days = WEEKS * 7;
  const mixed = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, weeks = bands => range(days).map(i => bands[i % 7][Math.floor(i / 7)].p);
  const coil = range(7).map(d => { const a = load('coil').filter(x => x.day === d); if (a.length < WEEKS) throw Error(`coil ${d}: only ${a.length}`); return mixed(a.sort((x, y) => x.score - y.score).slice(-WEEKS)); });
  // Piles are sorted by difficulty and cut into seven bands, leaving the very easiest and hardest out.
  const banded = k => { const a = load(k).sort((x, y) => x.score - y.score), n = Math.floor(a.length * 0.94 / 7), from = Math.floor(a.length * 0.03); if (n < WEEKS) throw Error(`${k}: only ${a.length}`); return range(7).map(d => { const b = mixed(a.slice(from + d * n, from + (d + 1) * n)).slice(0, WEEKS); console.log(k, 'weekday', d + 1, 'difficulty', Math.round(Math.min(...b.map(x => x.score))), 'to', Math.round(Math.max(...b.map(x => x.score)))); return b; }); };
  const all = { COIL: weeks(coil), BURROW: weeks(banded('burrow')) };
  fs.writeFileSync(new URL('../vipera/js/bank.js', import.meta.url), '// ' + days + ' days of Coil and Burrow, packed one per line. Made by tools/make-dailies.mjs, read by dailydata.js, proven by tests/dailies.mjs.\n' + Object.entries(all).map(([k, a]) => `export const ${k} = \`\n${a.map(p => write[k.toLowerCase()](p)).join('\n')}\`;\n`).join(''));
}
