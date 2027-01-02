// Which puzzle belongs to which day. Days 1 to 10 are written out below. After that come the 104 weeks in bank.js, and once those
// are used up they come round again mirrored, then upside down, then both, so it never runs out.
// The Run needs no data: its track comes from the day number (run.js).
import { beside, heading } from './puzzles.js';
export const WEEKS = 104, FIRST = 10;
const SPAN = WEEKS * 7, AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_!#%&()*+,.:;<=>?@[]^', cells = a => a.map(c => AZ[c]).join(''), nums = t => [...t].map(c => AZ.indexOf(c));
const steps = ds => { let o = AZ[ds.length]; for (let i = 0; i < ds.length; i += 3) o += AZ[ds[i] * 16 + (ds[i + 1] || 0) * 4 + (ds[i + 2] || 0)]; return o; }, unstep = t => { const [n, ...a] = nums(t); return a.flatMap(v => [v >> 4, v >> 2 & 3, v & 3]).slice(0, n); };
export const write = {
  coil: p => [p.w + '' + p.h, cells(p.rocks), cells(p.eggs), steps(p.sol.slice(1).map((c, i) => heading(p, p.sol[i], c)))].join(' '),
  burrow: p => [p.w + '' + p.h, cells(p.walls), cells(p.snake), cells(p.eggs), cells([p.exit]), steps(p.sol)].join(' '),
};
const size = t => ({ w: +t[0], h: +t[1] || 10 });
export const read = {
  coil: t => { const [s, r, e, d] = t.split(' '), p = { ...size(s), rocks: nums(r), eggs: nums(e) }; p.sol = [p.eggs[0]]; for (const x of unstep(d)) p.sol.push(beside(p, p.sol[p.sol.length - 1], x)); return p; },
  burrow: t => { const [s, w, b, e, x, d] = t.split(' '); return { ...size(s), walls: nums(w), snake: nums(b), eggs: nums(e), exit: nums(x)[0], sol: unstep(d) }; },
};
// The same puzzle seen in a mirror (1), upside down (2) or both (3).
export function turned(kind, p, way) {
  if (!way) return p;
  const c = k => { let x = k % p.w, y = Math.floor(k / p.w); if (way & 1) x = p.w - 1 - x; if (way & 2) y = p.h - 1 - y; return y * p.w + x; }, d = k => k % 2 ? way & 2 ? 4 - k : k : way & 1 ? 2 - k : k, q = { ...p };
  for (const k of ['rocks', 'eggs', 'walls', 'snake']) if (p[k]) q[k] = p[k].map(c); if ('exit' in p) q.exit = c(p.exit);
  if (p.sol) q.sol = p.sol.map(kind === 'burrow' ? d : c); return q;
}
let bank = null, asked = null;
export const stock = () => asked ||= import('./bank.js').then(m => { bank = Object.fromEntries(['coil', 'burrow'].map(k => [k, m[k.toUpperCase()].trim().split('\n')])); });
export const ready = day => day <= FIRST || !!bank;
export function puzzle(kind, day) { if (day <= FIRST) return EARLY[kind][day - 1]; const n = day - FIRST - 1; return turned(kind, read[kind](bank[kind][n % SPAN]), Math.floor(n / SPAN) % 4); }

export const COIL = [
  {w:5,h:5,rocks:[10],eggs:[18,23,15,12,6,1,8,14,3],sol:[18,19,24,23,22,21,20,15,16,17,12,11,6,5,0,1,2,7,8,13,14,9,4,3]},
  {w:5,h:6,rocks:[3,20],eggs:[25,23,15,1,11,18,4],sol:[25,26,27,28,29,24,23,22,21,16,15,10,5,0,1,2,7,6,11,12,17,18,19,14,13,8,9,4]},
  {w:6,h:6,rocks:[9,13],eggs:[26,19,6,2,5,17,33,22,15],sol:[26,32,31,30,24,25,19,18,12,6,0,1,7,8,2,3,4,5,11,10,16,17,23,29,35,34,33,27,28,22,21,20,14,15]},
  {w:6,h:6,rocks:[0,8,32],eggs:[23,4,21,7,20,31,27,28],sol:[23,17,11,5,4,10,16,22,21,15,9,3,2,1,7,6,12,13,14,20,19,18,24,30,31,25,26,27,33,34,35,29,28]},
  {w:6,h:7,rocks:[12,27],eggs:[7,8,18,9,10,28,34,31,30],sol:[7,6,0,1,2,8,14,13,19,18,24,25,26,20,21,15,9,3,4,5,11,10,16,17,23,22,28,29,35,41,40,34,33,39,38,32,31,37,36,30]},
  {w:6,h:7,rocks:[7,20,33],eggs:[37,40,17,10,25,2,8],sol:[37,36,30,31,32,38,39,40,41,35,34,28,29,23,17,11,5,4,10,16,22,21,27,26,25,24,18,19,13,12,6,0,1,2,3,9,15,14,8]},
  {w:6,h:7,rocks:[12,22,31,37],eggs:[17,34,39,15,11,0,20,36],sol:[17,23,29,28,34,35,41,40,39,38,32,33,27,21,15,16,10,11,5,4,3,9,8,2,1,0,6,7,13,14,20,26,25,19,18,24,30,36]},
  {w:7,h:7,rocks:[0,4,39],eggs:[37,21,3,22,38,32,12,34],sol:[37,44,43,42,35,36,29,28,21,14,7,8,1,2,3,10,9,16,15,22,23,30,31,38,45,46,47,48,41,40,33,32,25,24,17,18,11,12,5,6,13,20,19,26,27,34]},
  {w:7,h:7,rocks:[15,22,24,48],eggs:[23,30,0,11,19,33,39,37,35],sol:[23,16,17,18,25,32,31,30,29,28,21,14,7,0,1,8,9,2,3,10,11,4,5,6,13,12,19,20,27,26,33,34,41,40,47,46,39,38,45,44,37,36,43,42,35]},
  {w:7,h:8,rocks:[3,6,11,28],eggs:[49,48,43,40,22,10,26,4],sol:[49,50,51,52,53,54,55,48,47,46,45,44,43,42,35,36,37,38,39,40,41,34,33,32,31,30,29,22,21,14,15,8,7,0,1,2,9,10,17,16,23,24,25,18,19,26,27,20,13,12,5,4]},
];
export const BURROW = [
  {w:5,h:6,walls:[0,1,5,10,18,21,23],snake:[3,4,9],eggs:[26,22,15],exit:11,sol:[1,1,2,1,1,1,2,2,3,3,0,3]},
  {w:5,h:6,walls:[1,8,11,13,20,25,29],snake:[28,23,22],eggs:[5,17,24],exit:18,sol:[2,2,3,3,2,3,3,0,0,1,1,1,0,0,3,2]},
  {w:6,h:6,walls:[0,2,3,12,15,20,21,22,34,35],snake:[30,31,32],eggs:[19,28,24],exit:4,sol:[3,3,0,1,0,0,0,0,3,3,2,3,3]},
  {w:6,h:7,walls:[0,1,5,7,21,22,29,33,37,39,40],snake:[31,30,24],eggs:[32,10,2,34],exit:35,sol:[0,3,3,3,0,0,3,2,3,2,1,1,1,1,0,0,1,0]},
  {w:6,h:7,walls:[1,11,15,20,24,26,35,36,37,38,41],snake:[10,4,5],eggs:[40,7,21,28],exit:3,sol:[1,1,2,1,0,1,1,2,3,2,2,3,3,3,3,0,0,3]},
  {w:6,h:8,walls:[2,3,8,14,16,19,20,32,36,38,40,42,43],snake:[12,18,24],eggs:[10,31,47,35,9],exit:11,sol:[0,3,2,1,1,1,1,0,3,0,0,0,0,1,1,1,2,2,3,3,3,3,3,3,0,0]},
  {w:6,h:8,walls:[2,17,18,19,20,21,24,25,27,28,36,37,42,43,44],snake:[39,33,34],eggs:[12,0,22,35],exit:30,sol:[0,0,3,3,3,2,3,2,2,2,2,3,3,0,1,0,0,0,1,1,0,1,1,2,2,2,2,2]},
  {w:6,h:8,walls:[1,4,5,10,11,13,18,20,21,24,27,32,34],snake:[7,6,12],eggs:[2,8,28,45,16],exit:14,sol:[0,3,0,1,1,0,0,1,1,1,1,1,2,2,2,3,0,0,0,3,3,2,3,3,2,2]},
  {w:6,h:8,walls:[0,4,8,14,16,17,18,20,22,23,29,35,36,37,39],snake:[2,3,9],eggs:[21,26,6,38],exit:32,sol:[2,1,1,1,1,0,0,3,3,3,3,2,2,1,2,1,0,1,1,0,0,0,1,1,1,2,2,3,3]},
  {w:6,h:8,walls:[4,5,8,13,15,16,21,22,25,28,30,31,37,39,45],snake:[2,3,9],eggs:[11,26,1,12],exit:43,sol:[2,1,2,1,1,0,0,1,0,1,0,0,3,3,3,3,2,2,3,2,2,1,2,1,1,0,0,1,1,1,1,2]},
];
const EARLY = { coil: COIL, burrow: BURROW };
