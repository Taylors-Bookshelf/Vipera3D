// node tools/club-local.mjs [port] : the friends leaderboard's server on this computer, with a database in memory. For testing only.
import { createServer } from 'node:http'; import { DatabaseSync } from 'node:sqlite'; import { pathToFileURL } from 'node:url'; import worker from '../club/worker.js';
// Just enough of Cloudflare's database interface
export function memory() {
  const db = new DatabaseSync(':memory:'), prepare = (sql, v = []) => ({ bind: (...x) => prepare(sql, x), first: async () => db.prepare(sql).get(...v) ?? null, all: async () => ({ results: db.prepare(sql).all(...v) }), run: async () => db.prepare(sql).run(...v), now: () => db.prepare(sql).run(...v) });
  return { raw: db, prepare, batch: async list => { db.exec('BEGIN'); try { const out = list.map(x => x.now()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = { DB: memory() }, port = +process.argv[2] || 8787;
  createServer(async (q, s) => { const body = []; for await (const b of q) body.push(b); const r = await worker.fetch(new Request('http://localhost' + q.url, { method: q.method, body: q.method === 'POST' ? Buffer.concat(body) : undefined }), env); s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(await r.text()); }).listen(port, () => console.log('Friends leaderboard at http://localhost:' + port));
}
