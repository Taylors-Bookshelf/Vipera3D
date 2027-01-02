// The rules of Coil and Burrow, with no drawing in them. The game, the generator (tools/make-dailies.mjs) and the
// tests all use this one file, so a puzzle that was proven solvable is solvable under exactly the rules people play by.
// Cells are numbered row by row. Directions: 0 right, 1 down, 2 left, 3 up.
export const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const beside = (p, c, d) => { const x = c % p.w + DIR[d][0], y = Math.floor(c / p.w) + DIR[d][1]; return x < 0 || y < 0 || x >= p.w || y >= p.h ? -1 : y * p.w + x; };
export const heading = (p, a, b) => [0, 1, 2, 3].find(d => beside(p, a, d) === b) ?? -1;

// --- Coil: one snake, laid over every square, picking up the eggs in order -------------------------------------------
// p: { w, h, rocks, eggs (first is where it hatches, last is where it ends), sol }
export const coil = {
  // The path after touching cell c: a free neighbour extends it, and anything else changes nothing. There's no going back, so it can get stuck.
  put(p, path, c) {
    if (path.includes(c) || p.rocks.includes(c) || heading(p, path[path.length - 1], c) < 0) return path;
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
