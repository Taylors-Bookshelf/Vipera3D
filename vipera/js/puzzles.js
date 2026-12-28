// The rules of Coil, Burrow and Maze, with no drawing in them. The game, the generator (tools/make-dailies.mjs) and the
// tests all use this one file, so a puzzle that was proven solvable is solvable under exactly the rules people play by.
// Cells are numbered row by row. Directions: 0 right, 1 down, 2 left, 3 up.
export const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const beside = (p, c, d) => { const x = c % p.w + DIR[d][0], y = Math.floor(c / p.w) + DIR[d][1]; return x < 0 || y < 0 || x >= p.w || y >= p.h ? -1 : y * p.w + x; };
export const heading = (p, a, b) => [0, 1, 2, 3].find(d => beside(p, a, d) === b) ?? -1;

// --- Coil: one snake, laid over every square, picking up the eggs in order -------------------------------------------
// p: { w, h, rocks, eggs (first is where it hatches, last is where it ends), sol }
export const coil = {
  // The path after touching cell c: a free neighbour extends it, and the square it just came from takes one step back.
  // Any other covered square is simply in the way, so brushing against the body never undoes anything.
  put(p, path, c) {
    const at = path.indexOf(c); if (at >= 0) return at === path.length - 2 ? path.slice(0, -1) : path;
    if (p.rocks.includes(c) || heading(p, path[path.length - 1], c) < 0) return path;
    const e = p.eggs.indexOf(c); if (e > 0 && e !== coil.got(p, path) || e === p.eggs.length - 1 && path.length < coil.size(p) - 1) return path;   // in order, and the last egg only once every other square is covered
    return [...path, c];
  },
  got: (p, path) => p.eggs.filter(e => path.includes(e)).length,
  size: p => p.w * p.h - p.rocks.length,
  won: (p, path) => path.length === coil.size(p) && path[path.length - 1] === p.eggs[p.eggs.length - 1],
  // Each puzzle has one answer, so the longest shared start is how much of a path is right.
  right(p, path) { let i = 0; while (i < path.length && path[i] === p.sol[i]) i++; return i; },
};

// --- Burrow: one step at a time, every egg makes you longer, then leave ------------------------------------------------
// p: { w, h, walls, snake (head first), eggs, exit, sol (directions) }
// A step is never allowed onto any part of your own body, the tail end included.
export const burrow = {
  start: p => ({ body: p.snake, got: 0 }),                     // got: one bit per egg
  all: p => (1 << p.eggs.length) - 1,
  to(p, s, d) { const x = beside(p, s.body[0], d); return x < 0 || p.walls.includes(x) || s.body.includes(x) || x === p.exit && s.got !== burrow.all(p) ? -1 : x; },
  step(p, s, d) { const x = burrow.to(p, s, d); if (x < 0) return null; const e = p.eggs.indexOf(x), eat = e >= 0 && !(s.got >> e & 1); return { body: [x, ...(eat ? s.body : s.body.slice(0, -1))], got: eat ? s.got | 1 << e : s.got }; },
  won: (p, s) => s.body[0] === p.exit,
  // The fewest steps to the way out from any position, or null when there's no way left.
  solve(p, from = burrow.start(p), most = 400000) {
    const key = s => s.body.join() + '|' + s.got, q = [[from, -1, -1]], seen = new Set([key(from)]); let dead = 0;
    for (let i = 0; i < q.length && i < most; i++) {
      const s = q[i][0]; let ways = 0;
      for (let d = 0; d < 4; d++) {
        const n = burrow.step(p, s, d); if (!n) continue; ways++;
        if (burrow.won(p, n)) { const path = [d]; for (let j = i; q[j][1] >= 0; j = q[j][1]) path.unshift(q[j][2]); return { path, seen: q.length, dead }; }
        const k = key(n); if (!seen.has(k)) { seen.add(k); q.push([n, i, d]); }
      }
      if (!ways) dead++;
    }
    return null;
  },
};

// --- Maze: gather the eggs, then out by the gate as fast as you can ------------------------------------------------------
// p: { w, h, open (one bit per direction), start, exit, eggs }. The snake never doubles back, and never stops for a junction.
export const maze = {
  all: p => (1 << p.eggs.length) - 1,
  open: (p, c, d, got) => !!(p.open[c] >> d & 1) && (beside(p, c, d) !== p.exit || got === maze.all(p)),
  // Ways on from a cell when you arrived heading d (-1: anywhere).
  ways: (p, c, d, got) => [0, 1, 2, 3].filter(e => maze.open(p, c, e, got) && (d < 0 || e !== (d + 2) % 4)),
  // Every open side of a cell. When you play, the snake can also back up the way it came, so nothing is ever closed behind you.
  sides: (p, c, got) => maze.ways(p, c, -1, got),
  // The shortest way from a cell to the gate by way of every egg still left, as the player moves: { steps, cells }.
  best(p, c = p.start, got = 0) {
    const seen = new Set([c + ',' + got]), q = [[c, got, null, 0]];
    for (const n of q) {
      const [k, m, , steps] = n; if (k === p.exit) { const cells = []; for (let a = n; a; a = a[2]) cells.unshift(a[0]); return { steps, cells }; }
      for (const d of maze.sides(p, k, m)) { const x = beside(p, k, d), g = p.eggs.indexOf(x), t = g >= 0 ? m | 1 << g : m, id = x + ',' + t; if (!seen.has(id)) { seen.add(id); q.push([x, t, n, steps + 1]); } }
    }
    return null;
  },
  // The squares that lead from a to b in at most `far` steps, or null. This is how a finger's path is turned into squares.
  hop(p, a, b, got, far = 2) {
    const from = new Map([[a, -1]]); let edge = [a];
    for (let i = 0; i < far && !from.has(b); i++) { const next = []; for (const c of edge) for (const d of maze.sides(p, c, got)) { const x = beside(p, c, d); if (!from.has(x)) { from.set(x, c); next.push(x); } } edge = next; }
    if (!from.has(b)) return null; const way = []; for (let c = b; c !== a; c = from.get(c)) way.unshift(c); return way;
  },
  // For making puzzles: the fewest turns (then cells) to the gate without ever turning round; byLength swaps the two.
  solve(p, c = p.start, d = -1, got = 0, byLength = false) {
    const best = new Map(), bins = [[[c, d, got, 0, 0, null]]];
    for (let v = 0; v < bins.length; v++) for (const n of bins[v] || []) {
      const [k, e, m, turns, steps] = n, id = k * 64 * 5 + (e + 1) * 64 + m; if (best.has(id)) continue; best.set(id, 1);
      if (k === p.exit) { const cells = []; for (let a = n; a; a = a[5]) cells.unshift(a[0]); return { turns, steps, cells }; }
      for (const w of maze.ways(p, k, e, m)) { const x = beside(p, k, w), g = p.eggs.indexOf(x), t = e >= 0 && w !== e ? 1 : 0; (bins[v + (byLength ? 100 + t : t * 100 + 1)] ||= []).push([x, w, g >= 0 ? m | 1 << g : m, turns + t, steps + 1, n]); }
    }
    return null;
  },
};
