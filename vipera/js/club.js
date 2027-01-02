// The friends leaderboard without any drawing: who beats whom, points, and talking to the server (club/worker.js).
import { CLUB, dateOf } from './release.js';
export const KINDS = ['run', 'coil', 'burrow'], POINTS = [5, 3, 2], BACK = 8;            // points for 1st, 2nd and 3rd in each game each day; everyone else who finishes gets 1. BACK: how many days back results are sent
// Burrow is won on moves. After that, and in Coil from the start, fewer restarts win, and then the time. The Run is won on time.
export const counted = kind => kind === 'burrow' ? 'moves' : '';
const order = (r, kind) => [counted(kind) ? r.moves : 0, r.restarts || 0, r.ms];
export const ahead = (a, b) => { const x = order(a, a.kind), y = order(b, a.kind), i = x.findIndex((v, i) => v !== y[i]); return i >= 0 && x[i] < y[i]; };
// One game on one day, best first. A tie shares the place and its points.
export function ranked(scores, kind, day) { const all = scores.filter(s => s.kind === kind && s.day === day); return all.map(s => { const place = 1 + all.filter(o => ahead(o, s)).length; return { ...s, place, points: POINTS[place - 1] || 1 }; }).sort((a, b) => a.place - b.place); }
export const monday = day => day - (dateOf(day).getDay() + 6) % 7;
// The whole board for some days: [{ id, name, skin, points, place, per: { run: { points, score } } }]. score is there when it's a single day.
export function table(board, from, to = from) {
  const rows = board.members.map(m => ({ ...m, points: 0, per: {} })), by = new Map(rows.map(x => [x.id, x]));
  for (let d = from; d <= to; d++) for (const k of KINDS) for (const s of ranked(board.scores, k, d)) { const x = by.get(s.id); if (!x) continue; x.points += s.points; const p = x.per[k] ||= { points: 0, score: null }; p.points += s.points; p.place = s.place; p.score = from === to ? s : null; }
  for (const x of rows) x.place = 1 + rows.filter(o => o.points > x.points).length; return rows.sort((a, b) => a.place - b.place || a.name.localeCompare(b.name));
}
export const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const linkCode = t => /^club\.([A-Za-z2-9]{6})$/.exec(String(t || ''))?.[1].toUpperCase() || null;
// Where the server lives. Empty hides the whole feature. On your own computer it looks for tools/club-local.mjs.
export const home = () => CLUB || (/^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname || '') ? 'http://localhost:8787' : '');
export async function ask(body) { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000); try { const r = await fetch(home(), { method: 'POST', body: JSON.stringify(body), signal: stop.signal }); return await r.json(); } catch { return { error: 'offline' }; } finally { clearTimeout(t); } }
