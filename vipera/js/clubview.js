// The friends leaderboard on screen: start or join a club, the board, adding friends, and leaving.
import { ask, BACK, home, monday, nth, table } from './club.js';
import { big } from './cards.js';
import { dateOf } from './release.js';
// D.club: { id, key, code, name, owed: { 'run.16': 1 }, board }. owed: results the server hasn't confirmed yet, so playing offline loses nothing.
export function clubs(o) {
  const { app, D, el, store, icon, button, sheet, title, today, ABOUT, KINDS } = o, on = !!home(); let busy = null, tab = 'today', news = '';
  const mine = () => D.club?.board && table(D.club.board, today()).find(m => m.id === D.club.id);
  const skin = () => app.skin().id, WHY = { code: "No club has that code. Check it with your friend.", full: 'That club is full.', offline: "Couldn't reach the leaderboard. Check your connection and try again.", none: "That ghost isn't there any more." }, why = e => WHY[e] || 'Something went wrong. Try again in a moment.';
  // Send what's new and fetch the board. One at a time; anything that arrives meanwhile goes with the next one.
  function sync() {
    if (!on || !D.club) return Promise.resolve(null);
    return busy ||= (async () => {
      const c = D.club, ids = Object.keys(c.owed), list = []; for (const id of ids) { const [kind, day] = id.split('.'), b = D.done[id]?.best; if (!b || b.old || +day < today() - BACK || kind === 'run' && !b.steer) { delete c.owed[id]; continue; } list.push({ kind, day: +day, ms: b.ms, moves: b.moves || 0, restarts: b.restarts || 0, steer: kind === 'run' ? b.steer : undefined, was: JSON.stringify(b) }); }
      const now = list.slice(0, 30), r = await ask({ do: 'sync', id: c.id, key: c.key, name: c.name, skin: skin(), list: now.map(({ was, ...x }) => x) }); busy = null; if (D.club !== c) return null;
      if (r.error === 'gone') { D.club = null; store(); news = "You're no longer in that club."; } else if (!r.error) { for (const x of now) { const id = x.kind + '.' + x.day; if (JSON.stringify(D.done[id]?.best) === x.was) delete c.owed[id]; } c.board = { members: r.members, scores: r.scores, owner: r.owner }; c.stale = false; store(); } else c.stale = true;
      return !r.error && Object.keys(c.owed).length ? sync() : r;
    })();
  }
  async function enter(body, oops, b) { if (b.disabled) return; b.disabled = true; oops.textContent = ''; const r = await ask({ ...body, skin: skin() }); b.disabled = false; if (r.error || !r.key) { oops.textContent = why(r.error); return; } const from = today() - BACK, owed = {}; for (const id in D.done) if (+id.split('.')[1] >= from) owed[id] = 1; D.club = { id: r.id, key: r.key, code: r.code, name: body.name, owed, board: null }; D.name = body.name; store(); if (body.do === 'make') { sync(); invite(); } else board(); }
  // Not in a club yet
  function start(code) {
    const nm = el('input', 'code'), cd = el('input', 'code'), oops = el('p', 'oops', news); news = ''; oops.setAttribute('role', 'alert'); nm.placeholder = 'Your nickname'; nm.maxLength = 14; nm.value = D.name; nm.setAttribute('aria-label', 'Your nickname'); cd.placeholder = "Your friend's code"; cd.maxLength = 9; cd.value = code || ''; cd.autocapitalize = 'characters'; cd.autocomplete = 'off'; cd.spellcheck = false; cd.setAttribute('aria-label', "Your friend's code");
    const go = (what, b) => { const name = nm.value.trim(); if (!name) { oops.textContent = 'Pick a nickname first, so your friends know who you are.'; nm.focus(); return; } if (what === 'join' && cd.value.replace(/[^a-z0-9]/gi, '').length !== 6) { oops.textContent = 'A club code is six letters and numbers.'; cd.focus(); return; } enter({ do: what, name, code: cd.value }, oops, b); };
    const join = button(code ? 'big' : 'sun', 'Join', () => go('join', join)), make = button(code ? '' : 'big', 'Start a club', () => go('make', make)), fine = el('p', 'fine', 'Your club sees your nickname, your snake and your daily results, and can race your ghost. Use a nickname, not your full name. Leaving the club deletes all of it.');
    sheet('club', title(code ? 'Join the club' : 'Friends leaderboard', () => o.hub()), el('p', '', code ? 'A friend invited you to their daily leaderboard.' : 'Play the dailies against your friends. Everyone in a club shares one leaderboard.'), nm, oops, ...(code ? [cd, join, el('div', 'or', 'or'), el('div', 'row', make)] : [make, el('div', 'or', 'or join a friend'), el('div', 'join', cd, join)]), fine);
  }
  // The board
  function board() {
    if (!D.club) return start(); const body = el('div'), foot = el('p', 'fine'); foot.setAttribute('role', 'status');
    const paint = () => {
      const c = D.club; if (!c) return start(); foot.textContent = c.stale ? "Can't reach the leaderboard right now. Your results are saved and will be sent later." : ''; if (!c.board) { body.replaceChildren(el('p', '', c.stale ? '' : 'Getting the board…')); return; }
      const T = today(), from = tab === 'week' ? monday(T) : tab === 'today' ? T : T - 1, day = from, rows = table(c.board, from, tab === 'week' ? T : from), tabs = el('div', 'tabs', ...[['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week']].map(([id, n]) => { const b = button('', n, () => { tab = id; paint(); }); b.setAttribute('aria-pressed', tab === id); return b; }));
      const cell = (m, k) => { const p = m.per[k]; if (!p) return el('td', 'none', '–'); if (!p.score) return el('td', '', String(p.points)); const again = p.score.restarts, under = again ? again + (again > 1 ? ' restarts' : ' restart') : k === 'burrow' ? 'moves' : '', text = [k === 'run' ? (p.score.ms / 1000).toFixed(2) : k === 'burrow' ? String(p.score.moves) : big({ kind: k, ...p.score }), ...(under ? [el('small', '', under)] : [])], x = el('td'); if (m.id === c.id) { x.append(...text); return x; } x.append(button('', text, () => take(m, k, day, p.score, foot), `Take on ${m.name} at ${ABOUT[k][0]}: ${big({ kind: k, ...p.score })}`)); return x; };
      const head = el('tr', '', ...['', ...KINDS.map(k => ABOUT[k][0]), 'Points'].map(t => { const h = el('th', '', t); h.scope = 'col'; return h; }));
      body.replaceChildren(tabs, el('table', '', el('thead', '', head), el('tbody', '', ...rows.map(m => el('tr', m.id === c.id ? 'me' : '', el('td', '', el('div', 'who', el('i', m.points && m.place === 1 ? 'p1' : '', m.points ? String(m.place) : '–'), el('span', '', m.name))), ...KINDS.map(k => cell(m, k)), el('td', '', String(m.points)))))),
        el('p', 'fine', `${rows.length === 1 ? 'Just you so far. Add some friends! ' : tab === 'week' ? `Points since Monday, ${dateOf(from).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. ` : 'Tap a friend\'s result to take it on. '}In each game, 1st gets 5 points, 2nd 3, 3rd 2, and everyone else who finishes 1.`));
    };
    const p = sheet('club', title('Friends leaderboard', () => o.hub()), body, foot, button('big', 'Add friends', () => invite()), el('div', 'row', button('', 'Club settings', settings), button('', 'Back', () => o.hub()))); paint(); sync().then(() => { if (p.isConnected) paint(); }); return p;
  }
  async function take(m, kind, day, s, foot) { if (kind !== 'run') return o.race(kind, day, { name: m.name, ms: s.ms, moves: s.moves, restarts: s.restarts, skin: m.skin }); foot.textContent = `Getting ${m.name}'s ghost…`; const g = await ask({ do: 'ghost', id: D.club?.id, key: D.club?.key, who: m.id, day }); if (!foot.isConnected) return; const f = g.steer && o.real(day, g.steer); if (!f) { foot.textContent = why(g.error || 'none'); return; } foot.textContent = ''; o.race('run', day, { name: m.name, ms: f.ms, skin: m.skin, steer: g.steer }); }
  // Add friends: the code, large enough to read out, and a link that fills it in
  function invite() {
    const c = D.club, code = c.code.slice(0, 3) + ' ' + c.code.slice(3), box = el('input', 'big code'); box.value = code; box.readOnly = true; box.setAttribute('aria-label', 'Club code'); const t = el('textarea', 'code'); t.rows = 3; t.readOnly = true; t.setAttribute('aria-label', 'Invitation'); t.value = `Join my Vipera leaderboard! The code is ${code}` + (o.hosted ? `\n${o.SITE}#club.${c.code}` : '');
    const b = button('big', navigator.share && o.hosted ? 'Send an invitation' : 'Copy the invitation', () => navigator.share && o.hosted ? navigator.share({ text: t.value }).catch(() => { }) : o.copy(t, b));
    sheet('club', title('Add friends', board), el('p', '', 'Anyone with this code joins your leaderboard, so only give it to people you know.'), box, t, b, el('div', 'row', button('', 'See the leaderboard', board)));
  }
  function settings() {
    const c = D.club, nm = el('input', 'code'); nm.value = c.name; nm.maxLength = 14; nm.setAttribute('aria-label', 'Your nickname'); const save = () => { const v = nm.value.trim(); if (v && v !== c.name) { c.name = D.name = v; store(); } board(); };
    const sure = (b, t, f) => { let n = 0; b.onclick = () => { if (!n++) b.textContent = t; else f(); }; return b; }, oops = el('p', 'oops'); oops.setAttribute('role', 'alert'); const act = async (b, body, then) => { b.disabled = true; const r = await ask({ ...body, id: c.id, key: c.key }); b.disabled = false; if (r.error && r.error !== 'gone') oops.textContent = why(r.error); else then(); };
    const list = c.board?.owner ? c.board.members.filter(m => m.id !== c.id) : [], out = sure(button('', 'Leave the club', () => { }), 'Leave and delete my results?', () => act(out, { do: 'leave' }, () => { D.club = null; store(); o.hub(); }));
    sheet('club', title('Club settings', save), el('p', '', 'Your nickname'), nm, button('big', 'Save', save), ...(list.length ? [el('p', '', 'You started this club, so you can remove people.'), el('ul', '', ...list.map(m => { const b = sure(button('', 'Remove', () => { }), 'Really remove?', () => act(b, { do: 'remove', who: m.id }, () => b.closest('li').remove())); return el('li', '', el('span', '', m.name), b); }))] : []), oops, el('div', 'row', out));
  }
  // On the daily page and after a game
  const line = () => { const c = D.club, m = mine(), n = c.board?.members.length || 1; return n < 2 ? 'Add friends to get it going.' : m?.points ? `You're ${nth(m.place)} of ${n} today.` : `${n} players. Play today to get on the board.`; };
  function strip() { if (!on) return ''; const c = D.club, text = el('span', '', c ? line() : 'Race your friends at the dailies.'), x = el('div', 'clubstrip', icon('cup'), el('div', '', el('b', '', 'Friends leaderboard'), text), button('sun', c ? 'Open' : 'Start', () => { tab = 'today'; board(); })); if (c) sync().then(() => { if (x.isConnected && D.club) text.textContent = line(); }); return x; }
  function placed(r) { if (!on || !D.club || r.day < today() - 1) return ''; const b = button('placed', 'Friends leaderboard', () => { tab = r.day === today() ? 'today' : 'yesterday'; board(); }); sync().then(() => { const c = D.club, m = c?.board && table(c.board, r.day).find(x => x.id === c.id)?.per[r.kind], n = c?.board?.members.length; if (b.isConnected && m && n > 1) b.textContent = `${nth(m.place)} in your club's ${ABOUT[r.kind][0]}. See the leaderboard`; }); return b; }
  return { on, strip, placed, sync, sent(id) { if (on && D.club) D.club.owed[id] = 1; }, open(code) { tab = 'today'; if (code && D.club && D.club.code !== code) { sheet('club', title('Join another club?', () => board()), el('p', '', "You're already in a club, and you can be in one at a time. To join this one, leave yours first in Club settings."), button('big', 'My leaderboard', () => board())); return; } D.club ? board() : start(code); } };
}
