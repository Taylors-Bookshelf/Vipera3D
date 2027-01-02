// The friends leaderboard's little server. It runs on Cloudflare Workers with one D1 database, and it's the only part of Vipera that stores
// anything online: a nickname, a snake skin, and the last few weeks of daily results, for people who chose to join a club.
// Everything is one POST of JSON: { do: 'make' | 'join' | 'sync' | 'ghost' | 'leave' | 'remove', ... }. Each player holds a random key; only its hash is kept.
export const LAUNCH = '2026-12-18', MOST = 40, KEEP = 40;      // day 1 (same as vipera/js/release.js), people in a club, days a result is kept
const AZ = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', KINDS = ['run', 'coil', 'burrow'];       // letters that can't be mistaken for each other
const TABLES = [
  'CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, lock TEXT NOT NULL, club TEXT NOT NULL, name TEXT NOT NULL, skin TEXT NOT NULL, joined INTEGER NOT NULL, seen INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS by_club ON members (club)',
  'CREATE TABLE IF NOT EXISTS scores (id TEXT NOT NULL, kind TEXT NOT NULL, day INTEGER NOT NULL, ms INTEGER NOT NULL, moves INTEGER NOT NULL, restarts INTEGER NOT NULL, steer TEXT, PRIMARY KEY (id, kind, day))',
];
const random = n => { let out = ''; while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 248 && out.length < n) out += AZ[b % 31]; return out; };
const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const tidy = s => String(s || '').replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 14) || 'Snake', look = s => typeof s === 'string' && /^[a-z0-9]{1,20}$/.test(s) ? s : 'emerald';
const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
export const dayNow = (t = Date.now()) => Math.floor((t - Date.parse(LAUNCH + 'T00:00Z')) / 864e5) + 1;       // by Greenwich; players are at most a day either side
// A result worth keeping, or null. Nobody can lap a planet in under 14 seconds, even on power-ups all the way.
export function check(r, today) {
  if (!r || !KINDS.includes(r.kind) || !whole(r.day, Math.max(1, today - 8), today + 1)) return null; const run = r.kind === 'run';
  if (!whole(r.ms, run ? 14000 : 500, 864e5) || !whole(r.moves ?? 0, 0, 9999) || !whole(r.restarts ?? 0, 0, 9999)) return null; if (run && !/^[\w~-]{20,6000}$/.test(r.steer || '')) return null;
  return [r.kind, r.day, r.ms, run ? 0 : r.moves ?? 0, run ? 0 : r.restarts ?? 0, run ? r.steer : null];
}
let ready;
async function answer(q, db) {
  const one = (sql, ...v) => db.prepare(sql).bind(...v).first(), does = (sql, ...v) => db.prepare(sql).bind(...v), today = dayNow();
  if (q.do === 'make' || q.do === 'join') {
    let club = String(q.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (q.do === 'make') do club = random(6); while (await one('SELECT 1 x FROM members WHERE club = ?', club));
    else { const n = club.length === 6 ? (await one('SELECT COUNT(*) n FROM members WHERE club = ?', club)).n : 0; if (!n) return { error: 'code' }; if (n >= MOST) return { error: 'full' }; }
    const id = random(10), key = random(24); await does('INSERT INTO members (id, lock, club, name, skin, joined, seen) VALUES (?, ?, ?, ?, ?, ?, ?)', id, await hash(key), club, tidy(q.name), look(q.skin), Date.now(), today).run(); return { id, key, code: club };
  }
  const me = typeof q.id === 'string' && typeof q.key === 'string' && await one('SELECT * FROM members WHERE id = ?', q.id); if (!me || me.lock !== await hash(q.key)) return { error: 'gone' };
  const erase = id => db.batch([does('DELETE FROM scores WHERE id = ?', id), does('DELETE FROM members WHERE id = ?', id)]), first = () => one('SELECT id FROM members WHERE club = ? ORDER BY joined, id LIMIT 1', me.club);
  if (q.do === 'leave') { await erase(me.id); return { ok: true }; }
  if (q.do === 'remove') { if ((await first()).id !== me.id || q.who === me.id) return { error: 'no' }; const x = await one('SELECT club FROM members WHERE id = ?', String(q.who)); if (x?.club === me.club) await erase(q.who); return { ok: true }; }
  if (q.do === 'ghost') { const x = await one("SELECT m.name, m.skin, s.ms, s.steer FROM scores s JOIN members m ON m.id = s.id WHERE s.id = ? AND s.kind = 'run' AND s.day = ? AND m.club = ?", String(q.who), +q.day || 0, me.club); return x || { error: 'none' }; }
  if (q.do !== 'sync') return { error: 'what' };
  // Send in anything new, get the whole board back. A result only ever replaces a worse one.
  const puts = (Array.isArray(q.list) ? q.list.slice(0, 30) : []).map(r => check(r, today)).filter(Boolean).map(v => does(`INSERT INTO scores (id, kind, day, ms, moves, restarts, steer) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id, kind, day) DO UPDATE SET ms = excluded.ms, moves = excluded.moves, restarts = excluded.restarts, steer = excluded.steer
    WHERE (CASE WHEN excluded.kind = 'burrow' THEN excluded.moves ELSE 0 END, excluded.restarts, excluded.ms) < (CASE WHEN scores.kind = 'burrow' THEN scores.moves ELSE 0 END, scores.restarts, scores.ms)`, me.id, ...v));
  const name = q.name ? tidy(q.name) : me.name, skin = q.skin ? look(q.skin) : me.skin; if (name !== me.name || skin !== me.skin || me.seen !== today) puts.push(does('UPDATE members SET name = ?, skin = ?, seen = ? WHERE id = ?', name, skin, today, me.id));
  // First visit of the day: clear out old results, and people who haven't been by for four months.
  if (me.seen !== today) puts.push(does('DELETE FROM scores WHERE id IN (SELECT id FROM members WHERE club = ?) AND day < ?', me.club, today - KEEP), does('DELETE FROM scores WHERE id IN (SELECT id FROM members WHERE club = ? AND seen < ?)', me.club, today - 120), does('DELETE FROM members WHERE club = ? AND seen < ?', me.club, today - 120));
  if (puts.length) await db.batch(puts);
  const members = (await does('SELECT id, name, skin FROM members WHERE club = ? ORDER BY joined, id', me.club).all()).results, scores = (await does('SELECT s.id, s.kind, s.day, s.ms, s.moves, s.restarts FROM scores s JOIN members m ON m.id = s.id WHERE m.club = ? AND s.day >= ?', me.club, today - 8).all()).results;
  return { code: me.club, owner: members[0].id === me.id, members, scores };
}
const HEAD = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
const say = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: HEAD });
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: HEAD }); if (req.method !== 'POST') return say({ vipera: 'friends leaderboard', ok: true });
    const text = await req.text(); if (text.length > 60000) return say({ error: 'big' }, 413); let q; try { q = JSON.parse(text); } catch { } if (!q || typeof q !== 'object') return say({ error: 'what' }, 400);
    try { await (ready ||= env.DB.batch(TABLES.map(t => env.DB.prepare(t)))); return say(await answer(q, env.DB)); } catch (e) { ready = null; console.error(e); return say({ error: 'busy' }, 500); }
  },
};
