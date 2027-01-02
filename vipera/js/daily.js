// The dailies: the hub, the puzzle screen, results, sharing, racing a friend, and playtest notes.
import * as C from './config.js';
import { puzzle, ready, stock } from './dailydata.js';
import { GAMES } from './daygames.js';
import { RunView, clock } from './runview.js';
import { big, caption, card, full, lines, perfect, short } from './cards.js';
import * as run from './run.js';
import { ahead, counted, linkCode } from './club.js';
import { clubs } from './clubview.js';
import { AHEAD, BUILD, LAUNCH, PLAYTEST, REWARD, UNLOCK, VERSION, chestAt, dateName, dateOf } from './release.js';
const KINDS = ['run', 'coil', 'burrow'], SHOWN = 21;           // SHOWN: how many past days the hub lists with Tweaks open
const ABOUT = { coil: ['Coil', 'Cover every square, eggs in order'], burrow: ['Burrow', 'Eat, grow, and find the way down'], run: ['Run', 'One lap of a planet, flat out'] };
const I = { home: 'M4 11.500L12 4.500l8 7M6.500 9.500V19.500h11V9.500M10.500 19.500v-5h3v5', back: 'M15 5l-7 7 7 7', lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z', flame: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.500-4.500 2.500-6 .5 1.500 1 2 2 2.500C10.500 8 11 5 12 2z', flag: 'M6 21V4M6 5h11l-2.500 4L17 13H6', x: 'M6 6l12 12M18 6L6 18', calendar: 'M4.500 6.500h15v13h-15zM4.500 10.500h15M8.500 4v4M15.500 4v4M8.500 14h.01M12 14h.01M15.500 14h.01M8.500 17h.01M12 17h.01', tick: 'M5 12.500l4.500 4.500L19 7.500', again: 'M19 12a7 7 0 1 1-2.200-5.100M19 3v5h-5', hint: 'M9.500 18h5M10.500 21h3M8.500 15a6 6 0 1 1 7 0v0h-7z', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', cup: 'M7.500 4.500h9v5a4.500 4.500 0 0 1-9 0zM7.500 6H4.500c0 3 1 4.500 3.500 5M16.500 6h3c0 3-1 4.500-3.500 5M12 14v3.500M8.500 20h7M10 17.500h4', ghost: 'M5 20V11a7 7 0 0 1 14 0v9l-2.300-1.800L14.300 20 12 18.200 9.700 20l-2.400-1.800zM9.500 11v.5M14.500 11v.5' };
const hosted = (() => { try { return self === top && !/claude|anthropic/.test(location.hostname); } catch { return false; } })(), SITE = hosted ? location.href.split('#')[0] : '';

export function dailies(app) {                               // app: { save, store, skin, view, sfx, unlock, music, enter, leave, coins, el, reskin }
  const { save, store, el, sfx, view } = app, D = save.daily = { done: {}, scales: 0, name: '', again: {}, notes: [], streaks: {}, rules: 1, ghost: true, friends: {}, ...save.daily };
  delete D.tester;
  // Maze was one of the dailies until rules 4, and the Run got new tracks and speeds. Older Run times still count as finished.
  if (D.rules < 4) { for (const id in D.done) if (id.startsWith('run.')) { delete D.done[id].best.steer; D.done[id].best.old = true; } for (const id in D.friends) if (/^(run|maze)\./.test(id)) delete D.friends[id]; D.rules = 4; }
  const root = document.getElementById('daily'), cv = root.querySelector('canvas'), g = cv.getContext('2d'), $ = q => root.querySelector(q), rv = new RunView(view, document.getElementById('labels')), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = n => { const s = document.createElement('span'); s.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`; return s.firstChild; };
  const button = (cls, kids, f, label) => { const b = el('button', cls, ...[kids].flat()); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = e => { app.unlock(); sfx.click(); f(e); }; return b; };
  const today = () => { const [y, m, d] = LAUNCH.split('-').map(Number), n = new Date(); return Math.max(1, Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12) - new Date(y, m - 1, d, 12)) / 864e5) + 1); }, master = () => !!save.master, first = () => master() ? 1 : Math.max(1, today() - 1), open = () => today() + (master() ? AHEAD : 0);      // the days you can pick: yesterday and today, or everything with Tweaks open
  const unlocked = k => app.level() >= UNLOCK[k], streak = k => { const s = D.streaks[k]; return s && s.last >= today() - 1 ? s.n : 0; };
  const key = (k, d) => k + '.' + d, rec = (k, d) => D.done[key(k, d)];
  let now = null, raf = 0, prev = 0, area = null, kept = {}, W = 1, H = 1, dpr = 1, panel = null;

  // --- Panels: one card at a time over whatever is behind
  function sheet(cls, ...kids) { panel?.remove(); panel = el('div', 'sheet', el('div', 'card ' + cls, ...kids)); root.append(panel); root.classList.remove('hide'); panel.scrollTop = 0; return panel; }
  function shut() { panel?.remove(); panel = null; if (!now) root.classList.add('hide'); }
  const title = (t, close, ...more) => el('header', '', el('h2', '', t), ...more, button('icon', icon('x'), close, 'Close')), topbar = (t, ...more) => el('header', '', button('icon', icon('home'), shut, 'Home'), el('h2', '', t), ...more);

  const club = clubs({ app, D, el, store, icon, button, sheet, title, copy: (...a) => copy(...a), today, KINDS, ABOUT, hub: () => hub(), SITE, hosted, real: (day, t) => { const st = run.unpack(t); if (!st || st.length < 60 || st.length > 6000) return null; const s = run.replay(run.track(day), st); return s.done ? { ms: s.ms } : null; }, race: (kind, day, f) => { D.friends[key(kind, day)] = f; D.ghost = true; store(); invite(kind, day, true); } });
  // --- The hub
  function hub(day = now?.day || today()) {
    leaveGame(); catchUp(); root.className = ''; app.music(0.75); if (day < first() || day > open()) day = today(); if (!ready(day)) return fetching(() => hub(day));
    const T = today(), from = Math.max(first(), Math.min(day, T - SHOWN + 1)), soon = el('p', 'soon'); soon.setAttribute('role', 'status'); let timer = 0;
    const wait = () => { soon.textContent = 'Come back tomorrow!'; clearTimeout(timer); timer = setTimeout(() => { soon.textContent = ''; }, 2600); };
    const pick = d => { const shut = d > open(), n = KINDS.filter(k => rec(k, d)).length, b = button((d === day ? 'on' : '') + (d === T ? ' today' : '') + (shut ? ' shut' : ''), [el('b', '', String(dateOf(d).getDate())), shut ? icon('lock') : el('i', '', ...KINDS.map(k => el('s', rec(k, d) ? 'on' : '')))], shut ? wait : () => hub(d), dateName(d) + (shut ? ', opens tomorrow' : `, ${n} of ${KINDS.length} done`)); b.setAttribute('aria-pressed', d === day); return el('div', '', b, el('small', '', { [T - 1]: 'Yesterday', [T]: 'Today', [T + 1]: 'Tomorrow' }[d] || dateOf(d).toLocaleDateString('en-US', { weekday: 'short' }))); };
    const chips = el('div', 'days' + (master() ? ' all' : ''), el('div', '', button('cal', icon('calendar'), () => archive(day), 'Puzzle archive'), el('small', '', 'Archive')), ...Array.from({ length: Math.max(open(), T + 1) - from + 1 }, (_, i) => pick(from + i)));
    const tiles = el('div', 'tiles', ...KINDS.map(k => {
      const r = rec(k, day), f = D.friends[key(k, day)], shut = !unlocked(k) && !f, n = streak(k), pic = k === 'run' ? Object.assign(el('img'), { src: `worlds/run-${run.worldOf(day)}.jpg`, alt: '' }) : el('canvas');
      const b = button('tile ' + k + (shut ? ' locked' : ''), [pic, el('b', '', ABOUT[k][0]), el('span', '', shut ? `Beat level ${UNLOCK[k] - 1} in Snake Worlds to open` : r ? r.best.old ? 'Done' : k === 'run' ? 'Best ' + clock(r.best.ms) : `${perfect({ kind: k, ...r.best }) ? 'Perfect' : 'Done'}: ${big({ kind: k, ...r.best })}` : ABOUT[k][1])], () => begin(k, day)); b.disabled = shut; if (k !== 'run') preview(pic, k, day);
      if (shut) { const i = icon('lock'); i.classList.add('lock'); b.append(i); return b; } if (r) b.append(perfect({ kind: k, ...r.best }) ? el('em', 'star', '★') : el('em', '', '✓')); if (f) b.append(el('u', '', (f.name || 'A friend') + (k === 'run' ? ' is waiting: ' + clock(f.ms) : ': ' + full({ kind: k, ...f }))));
      b.append(el('div', 'streak' + (n ? ' on' : ''), icon('flame'), n ? n + '-day streak' : 'No streak yet')); return b;
    }));
    const earn = el('div', 'earnscale', el('span', 'num', el('i', 'scale'), String(D.scales)), el('p', '', 'Complete each daily puzzle to earn a scale. Scales can be used in the shop to unlock exclusive skins and perks!'), button('sun', 'Shop', () => { shut(); app.shop(); }));
    const test = PLAYTEST ? [el('div', 'lab', el('b', '', 'This is a playtest. Tell us what works and what doesn\'t.'), el('div', 'row', button('', D.notes.length ? `Playtest notes (${D.notes.length})` : 'Playtest notes', notes)))] : [];
    const p = sheet('hub', topbar('Daily Games', el('span', 'pill', el('i', 'coin'), save.coins.toLocaleString('en-US'))), earn, club.strip(), rewards(), chips, soon, tiles, ...test); const on = chips.querySelector('button.on'); if (on) chips.scrollLeft = on.offsetLeft - chips.clientWidth / 2 + 24; return p;
  }
  // Only a dialog for now: there's nothing to buy yet.
  function archive(day) { sheet('small', el('h2', '', 'Puzzle archive'), el('p', '', 'Purchase the Supporter Pack to unlock the archive of 1,200+ puzzles, an exclusive snake skin, and to support our work!'), el('p', 'fine', 'Coming soon.'), button('big', 'Close', () => hub(day))); }
  // What a streak earns, as a line of days with a chest at each reward. The line is filled in as far as your longest streak now.
  const chestPic = c => { const [lid, box] = { 5: ['#4a9be8', '#2f74c0'], 10: ['#8a4fe8', '#6a34c4'] }[c.scales] || ['#c97a3a', '#a85f28'], s = el('span'); s.innerHTML = `<svg viewBox="0 0 74 60" aria-hidden="true"><path d="M7 26C7 10 18 5 37 5s30 5 30 21z" fill="${lid}"/><path d="M5 27h64v26a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="${box}"/><path d="M5 25h64v7H5zM15 7l7-1.500V57h-7zM52 5.500L59 7v50h-7z" fill="#ffd23f"/><rect x="30" y="22" width="14" height="17" rx="4" fill="#fff3c4"/><circle cx="37" cy="30" r="3" fill="#11323c"/></svg>`; return s.firstChild; };
  function rewards() {
    const days = Array.from({ length: 40 }, (_, i) => i + 1).filter(chestAt), top = KINDS.reduce((a, k) => streak(k) > streak(a) ? k : a, 'run'), n = streak(top), at = days.filter(d => d <= n).length, from = days[at - 1] || 0, to = days[at], reach = !to ? days.length : at ? at - 0.5 + (n - from) / (to - from) : n / to / 2;                // in chests along the line; each one sits in the middle of its share
    const line = el('ol', 'line', ...days.map(d => { const c = chestAt(d); return el('li', (d <= n ? 'on' : '') + (c.scales === 10 ? ' royal' : c.scales === 1 ? ' little' : ''), chestPic(c), el('s'), el('b', '', 'Day ' + d), el('span', '', el('i', 'coin'), c.coins.toLocaleString('en-US')), el('span', '', el('i', 'scale'), String(c.scales))); })); line.style.setProperty('--at', reach / days.length * 100 + '%');
    return el('div', 'streaks', el('div', 'head', el('b', '', 'Streak rewards'), n ? el('span', 'now', icon('flame'), `${ABOUT[top][0]}: ${n} ${n === 1 ? 'day' : 'days'}`) : ''), el('p', '', 'Finish the same game every day to build its streak. Each game has its own, so you can win every chest three times.'), line, el('p', 'fine', 'From day 30, a royal chest every 10 days.'));
  }
  // Days past the first ten come in one small file, fetched the first time it's needed
  function fetching(then) { sheet('small', el('h2', '', 'Just a second…'), el('p', '', "Getting today's puzzles.")); const mine = panel; return stock().then(() => { if (panel === mine) { shut(); then(); } }, () => { if (panel === mine) sheet('small', el('h2', '', "Couldn't load the puzzles"), el('p', '', 'Check your connection and try again.'), button('big', 'Try again', () => fetching(then)), button('link', 'Close', shut)); }); }
  // A small live picture of the actual puzzle
  function preview(c, k, day) {
    const w = 300, h = 200, q = 2; c.width = w * q; c.height = h * q; const b = c.getContext('2d'), quiet = { skin: app.skin(), sfx: {}, calm: true, ms: () => 0, begin() { }, won() { }, tip() { }, changed() { } }; b.scale(q, q);
    const G = new GAMES[k](puzzle(k, day), quiet); G.layout(w, h, k === 'burrow' ? { x: 30, y: 46, w: 240, h: 146 } : { x: 30, y: 18, w: 240, h: 164 }); if (k === 'coil') G.t = 0.9; G.draw(b, 0, q);
  }

  // --- A round
  function begin(kind, day, quick = false) {
    if (kind !== 'run' && !ready(day)) return fetching(() => begin(kind, day, quick)); shut(); const wasRun = now?.kind === 'run'; if (now && now.kind !== kind) endGame(); root.classList.remove('hide'); root.className = kind; const friend = D.friends[key(kind, day)]; app.enter(); app.music(1, kind === 'run' ? 'run' : 'world'); $('.name').replaceChildren(el('b', '', ABOUT[kind][0]), el('small', '', dateName(day)));
    if (kind === 'run') {
      const best = rec('run', day)?.best, from = friend ? { ...friend, steer: run.unpack(friend.steer), skin: C.SKINS.find(s => s.id === friend.skin) || app.skin() } : best?.steer ? { ms: best.ms, steer: run.unpack(best.steer), skin: app.skin(), name: '' } : null; now = { kind, day, ghost: from, friend: !!friend };
      const go = () => { rv.start({ day, skin: app.skin(), ghost: from, friend: !!friend, showGhost: D.ghost, quick, env: { sfx, calm, started() { }, finish: ran } }); paintGhost(); play(); };
      if (wasRun && rv.day === day) go(); else { app.curtain(C.ARENAS[run.worldOf(day) - 1], go); } bar(); return;
    }
    let G = kept[key(kind, day)]; if (!G || G.over) { const st = { ms: 0, going: false }, env = { skin: app.skin(), sfx, calm, ms: () => st.ms, begin() { st.going = true; if (!st.kept) { st.kept = true; keep(kind, day, G.restarts + 1); } }, won: () => solved(), tip: t => { $('.tip').textContent = t; }, changed: paint }; $('.tip').textContent = ''; now = { kind, day, st, friend: !!friend }; G = new GAMES[kind](puzzle(kind, day), env); G.st = st; G.restarts = D.again[key(kind, day)] ?? (rec(kind, day) ? 1 : 0); kept[key(kind, day)] = G; } else { G.env.skin = app.skin(); G.up(); G.tips(); }
    now = { kind, day, st: G.st, G, friend: !!friend }; bar(); size(); paint(); play();
  }
  // How many restarts the next fresh try starts with. From your first move on, that's one more: leaving the page or playing again after
  // you've finished counts just like the Restart button.
  function keep(kind, day, n) { D.again[key(kind, day)] = n; store(); }
  function play() { cancelAnimationFrame(raf); prev = performance.now(); raf = requestAnimationFrame(frame); }
  function frame(t) { raf = requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.25, (t - prev) / 1000)); prev = t; tick(dt); }
  function tick(dt) { if (!now) return; if (now.kind === 'run') return rv.frame(dt); const { G, st } = now; if (st.going && !G.over && !panel) { st.ms += dt * 1000; } $('.time').textContent = short(st.ms); g.setTransform(dpr, 0, 0, dpr, 0, 0); G.draw(g, Math.min(dt, 0.05), dpr); }
  // endGame clears the way for another game; leaveGame goes back to the home screen, rebuilding its planet if a Run has been shown since.
  let ranHere = false;
  function endGame() { if (!now) return false; cancelAnimationFrame(raf); if (now.kind === 'run') { rv.stop(); ranHere = true; } now = null; return true; }
  function leaveGame() { if (!endGame()) return; const used = ranHere; ranHere = false; app.leave(used); }
  function size() { if (!now || now.kind === 'run') return; W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr; const r = $('.area').getBoundingClientRect(); now.G.layout(W, H, { x: r.x, y: r.y, w: r.width, h: r.height }); }
  addEventListener('resize', () => { size(); });
  function bar() {
    const b = $('.dbar'), k = now.kind; if (k === 'run') { b.replaceChildren(); return; } const G = () => now.G, act = (n, label, f) => button('act', [icon(n), label], f);
    const pad = k === 'burrow' ? [el('div', 'pad', ...[[3, 'up'], [2, 'left'], [1, 'down'], [0, 'right']].map(([d, n]) => { const x = el('button', 'p-' + n, icon(n)); x.type = 'button'; x.setAttribute('aria-label', n[0].toUpperCase() + n.slice(1)); x.onpointerdown = e => { e.preventDefault(); app.unlock(); G().key(d); }; x.onclick = e => { if (!e.detail) G().key(d); }; return x; }))] : [];
    b.replaceChildren(el('div', '', act('hint', 'Hint', () => G().hint())), ...pad, el('div', '', Object.assign(act('again', 'Restart', () => { if (G().again()) { now.st.kept = false; keep(now.kind, now.day, G().restarts); } }), { id: 'restart' })));
  }
  function paint() { if (!now?.G) return; $('#restart')?.classList.toggle('call', now.G.stuck); const f = now.friend && D.friends[key(now.kind, now.day)]; $('.dinfo').replaceChildren(...now.G.info().concat(f ? [[f.name || 'Friend', big({ kind: now.kind, ...f })]] : []).map(([a, b]) => el('span', 'chip', a + ' ', el('b', '', String(b))))); }
  const at = e => [e.clientX, e.clientY]; let held = null;
  root.addEventListener('pointerdown', e => { if (!now || panel || e.target.closest('button, input, textarea')) return; app.unlock(); held = e.pointerId; try { root.setPointerCapture(e.pointerId); } catch { } now.kind === 'run' ? rv.down(e.clientX, e.pointerType === 'mouse') : now.G.down(...at(e)); });
  root.addEventListener('pointermove', e => { if (!now || panel) return; if (now.kind === 'run') { if (e.pointerType === 'mouse' || e.pointerId === held) rv.move(e.clientX, e.pointerType === 'mouse'); } else if (e.pointerId === held) for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) now.G.move(...at(x)); });
  for (const t of ['pointerup', 'pointercancel']) root.addEventListener(t, e => { if (e.pointerId !== held) return; held = null; if (now) now.kind === 'run' ? rv.up() : now.G.up(); });
  const KEY = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 };
  addEventListener('keydown', e => { if (!now || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.code === 'Escape') return panel ? now.kind === 'run' && rv.paused && resume() : back(); if (panel) return; const d = KEY[e.code]; if (d !== undefined) { e.preventDefault(); if (now.kind === 'run') { if (d === 0 || d === 2) rv.key(d ? 'l' : 'r', true); } else now.G.key(d); } else if (e.code === 'KeyR' && now.kind === 'run') begin('run', now.day, true); });
  addEventListener('keyup', e => { const d = KEY[e.code]; if (now?.kind === 'run' && (d === 0 || d === 2)) rv.key(d ? 'l' : 'r', false); });
  function back() { if (!now) return; if (now.kind === 'run' && !rv.told) return pause(); hub(); }
  function pause() { if (rv.paused || rv.me.s.done) return; rv.paused = true; sheet('small', el('h2', '', 'Paused'), el('p', '', now.friend ? `You're racing ${whose(now.ghost.name)} ghost: ${clock(now.ghost.ms)}.` : 'This attempt is on hold.'), now.ghost ? ghostRow(now.friend ? now.ghost.name : null) : '', button('big', 'Resume', resume), el('div', 'row', button('', 'Start again', () => begin('run', now.day, true)), button('', 'All games', () => hub()))); }
  function resume() { shut(); rv.paused = false; rv.wait = 0.66; rv.count = 1; prev = performance.now(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && now?.kind === 'run' && !panel) pause(); });
  const setGhost = on => { D.ghost = rv.showGhost = on; store(); paintGhost(); };
  function paintGhost() { const b = $('.ghost'); b.classList.toggle('hide', !now?.ghost); if (!now?.ghost) return; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', D.ghost); b.setAttribute('aria-label', now.friend ? `Show ${whose(now.ghost.name)} ghost` : 'Show my best run'); b.replaceChildren(icon('ghost'), now.friend ? 'Ghost' : 'My best', el('i', 'sw')); }
  const whose = name => name ? name + "'s" : "your friend's";
  function ghostRow(name) { const b = button('ghostrow', [icon('ghost'), el('span', '', name === null ? 'Show my best run' : `Show ${whose(name)} ghost`), el('i', 'sw')], () => { setGhost(!D.ghost); b.setAttribute('aria-checked', D.ghost); }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', D.ghost); return b; }

  // --- Finishing
  // Today's tick for a game's streak: once a day, with a chest when it reaches one. Null if today already counts.
  function credit(kind) { if (D.streaks[kind]?.last === today()) return null; const n = streak(kind) + 1, c = chestAt(n); D.streaks[kind] = { n, last: today() }; if (c) { save.coins += c.coins; D.scales += c.scales; } return { n, chest: c && { ...c, n } }; }
  // A friend further east can be a day ahead. What you finished early counts once your own calendar gets there.
  function catchUp() { let any = false; for (const k of KINDS) { const id = key(k, today()); if (D.early?.[id]) { delete D.early[id]; any = true; if (D.done[id]) credit(k); } } if (any) { store(); app.coins(); } }
  function record(kind, day, r) {
    const id = key(kind, day), old = D.done[id], better = !old || old.best.old || ahead(r, old.best); let gift = null;
    if (!old) { save.coins += REWARD; D.scales++; gift = { coins: REWARD }; }
    // A streak grows by one for each day in a row that you finish that day's puzzle on the day itself. A friend's challenge counts for the
    // day you play it, whichever day it was made for, so an invite sent last night is never wasted.
    const mine = day === today(), via = !!D.friends[id], paid = mine || via ? credit(kind) : null, chest = paid?.chest || null; if (via && day > today()) D.early = { ...D.early, [id]: 1 };
    const slim = { ...r, steer: r.steer && run.pack(r.steer) }; D.done[id] = { first: old ? old.first : { ...slim, steer: undefined }, best: better ? slim : old.best, tries: (old?.tries || 0) + 1 }; club.sent(id); store(); app.coins(); return { better: better && !!old && !old.best.old, gift, chest, counts: !!paid, tries: D.done[id].tries, best: D.done[id].best };
  }
  function solved() { const { kind, day, G, st } = now, r = { kind, day, ms: Math.round(st.ms), ...G.result(), hints: G.hints }; done(r, record(kind, day, r)); }
  function ran(s) { const r = { kind: 'run', day: now.day, ms: s.ms, steer: s.steer, bumps: s.bumps.length, top: s.bestTop, shaves: s.shaves, bites: s.food.size }; done(r, record('run', now.day, r)); }
  function done(r, o) {
    const id = key(r.kind, r.day), f = D.friends[id], who = f?.name || 'Your friend', beat = f && ahead(r, f), T = today(), on = f ? T : r.day, next = [r.kind, ...KINDS].find(k => !rec(k, on) && unlocked(k)), name = ABOUT[r.kind][0], days = streak(r.kind);
    const counts = f && o.counts ? el('p', 'counts', icon('tick'), el('span', '', `${r.day === T ? `This counts as your ${name} for today.` : `This was ${whenIs(r.day)} ${name}, and it counts toward today's streak.`}${days > 1 && !o.chest ? ` ${days}-day streak!` : ''}`)) : '';
    const head = f ? beat ? `You beat ${who}!` : `${who} is still ahead` : { perfect: 'Perfect!', coil: 'All coiled up!', burrow: 'Down the hole!', run: o.better ? 'New best!' : 'Finished!' }[perfect(r) ? 'perfect' : r.kind];
    const vs = f ? el('p', 'vs', r.kind === 'run' ? `${(Math.abs(r.ms - f.ms) / 1000).toFixed(3)} s ${beat ? 'in front of' : 'behind'} their ${clock(f.ms)}` : `${who}: ${full({ kind: r.kind, ...f })}`) : '';
    const note = r.kind === 'run' ? [`${r.bumps ? r.bumps + (r.bumps > 1 ? ' bumps' : ' bump') : 'No bumps'}${r.shaves ? `, ${r.shaves} close ${r.shaves === 1 ? 'call' : 'calls'}` : ''}${r.top ? `, top speed held for ${(r.top / 120).toFixed(1)} s` : ''}.`, o.best.ms < r.ms ? ` Your best is ${clock(o.best.ms)}.` : ''].join('') : lines(r)[0] + '.';
    const gift = o.gift ? [el('div', 'gift', el('span', '', el('i', 'coin'), '+' + o.gift.coins), el('span', '', el('i', 'scale'), '+1'))] : [];
    if (o.chest) { const c = o.chest; gift.push(el('div', 'chest', chestPic(c), el('div', '', el('b', '', `${c.name}: ${c.n}-day streak!`), el('span', '', el('i', 'coin'), `+${c.coins.toLocaleString('en-US')}  `, el('i', 'scale'), `+${c.scales}`)))); setTimeout(sfx.chest, 450); }
    sheet('done', el('h2', '', head), el('div', 'big num', big(r)), vs, el('p', '', note), counts, club.placed(r), ...gift, button('big', 'Share', () => share(r)), el('div', 'row', button('sun', r.kind === 'run' ? 'Send my ghost' : 'Challenge a friend', () => challenge(r)), button('', r.kind === 'run' ? 'Run again' : 'Play again', () => begin(r.kind, r.day, true)), next ? button('', (on === r.day ? 'Next: ' : "Today's ") + ABOUT[next][0], () => begin(next, on)) : button('', 'All games', () => hub())), ...(PLAYTEST ? [rate(r.kind, r.day, r)] : []), next ? button('link', 'All games', () => hub()) : '');
  }
  function back2(r) { done(r, { better: false, gift: null, tries: D.done[key(r.kind, r.day)].tries, best: D.done[key(r.kind, r.day)].best }); }
  // Copying needs a click, and some browsers refuse; then the text stays selected for the player to copy.
  async function copy(box, b, word = 'Copied') { box.focus(); box.select(); let ok = false; try { await navigator.clipboard.writeText(box.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { } } const was = b.textContent; b.textContent = ok ? word : 'Press and hold to copy'; setTimeout(() => { b.textContent = was; }, 2200); }
  const area2 = (t, rows, label) => { const a = el('textarea', 'code'); a.value = t; a.rows = rows; a.readOnly = true; a.setAttribute('aria-label', label); return a; };
  function share(r) {
    const c = card(r, app.skin()), img = el('img'); img.alt = 'Your share card'; img.src = c.toDataURL('image/png'); const t = area2(caption(r, SITE), 4, 'Message to share'), b = button('big', navigator.share && hosted ? 'Share' : 'Copy the message', async () => { if (navigator.share && hosted) { try { const file = new File([await new Promise(ok => c.toBlob(ok, 'image/png'))], `vipera-${r.kind}-day-${r.day}.png`, { type: 'image/png' }), full = { text: t.value, files: [file] }; await navigator.share(navigator.canShare?.(full) ? full : { text: t.value }); } catch { } } else copy(t, b); });
    const save2 = hosted ? [button('', 'Save the picture', () => { const a = el('a'); a.href = img.src; a.download = `vipera-${r.kind}-day-${r.day}.png`; a.click(); })] : []; sheet('share', title('Share', () => back2(r)), img, hosted ? '' : el('p', 'fine', 'Press and hold the picture (or right-click) to save it.'), t, b, el('div', 'row', ...save2, button('', 'Back', () => back2(r))));
  }
  function challenge(r) {
    const nm = el('input', 'code'); nm.placeholder = 'Your name, if you like'; nm.maxLength = 14; nm.value = D.name; nm.setAttribute('aria-label', 'Your name, shown to your friend');
    const make = () => { const c = run.encode({ kind: r.kind, day: r.day, name: nm.value, skin: app.skin().id, steer: r.steer, ms: r.ms, moves: r.moves || 0, restarts: r.restarts }); return hosted ? SITE + '#' + c : c; }, t = area2(make(), 4, 'Challenge code'); nm.oninput = () => { D.name = nm.value; store(); t.value = make(); };
    const b = button('big', navigator.share && hosted ? 'Send' : hosted ? 'Copy the link' : 'Copy the code', () => navigator.share && hosted ? navigator.share({ text: `Beat my ${ABOUT[r.kind][0]}: ${big(r)}`, url: t.value }).catch(() => { }) : copy(t, b));
    sheet('share', title(r.kind === 'run' ? 'Send my ghost' : 'Challenge a friend', () => back2(r)), el('p', '', r.kind === 'run' ? `Your whole run, ${clock(r.ms)}, is inside this ${hosted ? 'link' : 'code'}. They race it exactly as you drove it.` : `They play the same puzzle and try to beat ${full(r)}. ${counted(r.kind) ? `Fewest ${counted(r.kind)} wins. If that's a tie, fewer restarts, then the faster time.` : 'Fewer restarts wins, then the faster time.'}`), nm, t, b, el('p', 'fine', hosted ? 'Tapping it starts the challenge straight away. Nothing is stored online, and the name is only in this link.' : 'Links work once the game is on its own site.'), el('div', 'row', button('', 'Back', () => back2(r))));
  }
  // A friend's link opens one card that says who you're up against, then the race or puzzle, even if you haven't reached the level that opens that game.
  function receive(text) {
    const c = run.decode(text); if (!c) return false; leaveGame(); app.home(); root.className = ''; const who = c.name || 'your friend';
    if (c.gone) { sheet('small', el('h2', '', 'Maze has been retired'), el('p', '', `It's no longer one of the daily games. Challenge ${who} at another one instead.`), button('big', 'Daily Games', () => hub())); return true; }
    if (c.old) { sheet('small', el('h2', '', 'That challenge is out of date'), el('p', '', `${ABOUT[c.kind][0]} has changed since it was sent. Ask ${who} to play again and send a new one.`), button('big', 'Daily Games', () => hub())); return true; }
    if (c.day > Math.max(open(), today() + 1)) { sheet('small', el('h2', '', 'Not out yet'), el('p', '', `That one opens on ${dateName(c.day)}. Try the link again then.`), button('big', 'Daily Games', () => hub())); return true; }
    D.friends[key(c.kind, c.day)] = { name: c.name, ms: c.ms, moves: c.moves, restarts: c.restarts, skin: c.skin, steer: c.steer && run.pack(c.steer) }; D.ghost = true; store(); invite(c.kind, c.day); return true;
  }
  const whenIs = d => d === today() ? "today's" : d === today() - 1 ? "yesterday's" : d === today() + 1 ? "tomorrow's" : dateName(d) + "'s";
  const snakePic = id => { const a = app.portrait(C.SKINS.some(s => s.id === id) ? id : 'emerald'), c = el('canvas'); c.width = a.width; c.height = a.height; c.getContext('2d').drawImage(a, 0, 0); return c; };
  // Who challenged you, to what, and that it counts. One tap starts it.
  function invite(kind, day, board = false) {
    const f = D.friends[key(kind, day)], name = ABOUT[kind][0], runs = kind === 'run', r = rec(kind, day), T = today(), pic = snakePic(f.skin);
    const counts = day === T ? r ? `You've already done today's ${name}. Beat your best and it's saved.` : `Finishing also counts as your ${name} for today.` : day > T ? `It's already tomorrow where ${f.name || 'your friend'} is. Finishing counts for you too.` : `This is ${whenIs(day)} ${name}. Finishing it still counts toward today's streak.`;
    sheet('small invite', el('div', 'rival' + (runs ? ' spook' : ''), pic), el('h2', '', board ? `Take on ${f.name}` : `${f.name || 'A friend'} challenged you!`), el('p', 'what', runs ? `Race ${whose(f.name)} ghost in the daily Run` : `Beat ${whose(f.name)} daily ${name}`), el('div', 'big num', big({ kind, ...f })),
      runs ? el('p', '', `The see-through snake beside you is ${f.name || 'your friend'}, exactly as they drove it. Cross the line first to win.`) : el('p', '', `${counted(kind) ? full({ kind, ...f }) : f.restarts ? `With ${f.restarts} ${f.restarts > 1 ? 'restarts' : 'restart'}` : 'With no restarts'}. ${counted(kind) ? `Fewest ${counted(kind)} wins, then fewer restarts, then the faster time.` : 'Fewer restarts wins, then the faster time.'}`),
      runs ? ghostRow(f.name) : '', el('p', 'counts', icon('tick'), el('span', '', counts)), button('big', runs ? 'Race!' : 'Play', () => begin(kind, day)), button('link', 'Not now', () => board ? club.open() : hub()));
  }

  // --- Playtest notes: kept on this device until the tester copies them out
  const RATE = [['good', 'Good'], ['easy', 'Too easy'], ['hard', 'Too hard'], ['broken', "Something's broken"]];
  function rate(kind, day, r, preset) {
    const note = el('textarea', 'code'); note.rows = 2; note.placeholder = 'Anything to add? (optional)'; note.setAttribute('aria-label', 'Your note'); let pick = preset || null; const out = el('p', 'fine', ''), put = button('sun', 'Save note', () => { const G = kept[key(kind, day)]; D.notes.push({ kind, day, pick, note: note.value.trim().slice(0, 600), ms: r?.ms ?? Math.round(now?.st?.ms || 0), done: !!r, moves: r?.moves, restarts: r?.restarts ?? G?.restarts ?? 0, hints: r?.hints ?? G?.hints ?? 0, log: kind === 'run' ? r ? run.pack(r.steer) : '' : (G?.log || []).join(' ').slice(-1500), path: kind === 'coil' && G ? G.path.join(' ') : '', screen: `${innerWidth}x${innerHeight} ${navigator.maxTouchPoints ? 'touch' : 'mouse'}` }); store(); box2.replaceChildren(el('p', 'ok', 'Saved. Find it under Playtest notes.')); });
    const more = el('div', pick ? '' : 'hide', note, put), chips = el('div', 'chips', ...RATE.map(([id, n]) => { const b = button(pick === id ? 'on' : '', n, () => { pick = id; for (const x of chips.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } more.classList.remove('hide'); }); return b; })), box2 = el('div', 'rate', el('b', '', `Playtest: how was this ${ABOUT[kind][0]}?`), chips, more, out); return box2;
  }
  function flag() { if (!now) return; if (now.kind === 'run') { rv.paused = true; } const { kind, day } = now, close = () => { shut(); if (now?.kind === 'run') { panel = null; if (!rv.me.s.done) resume(); else rv.paused = false; } prev = performance.now(); }; sheet('small', title('Playtest note', close), rate(kind, day, null, 'broken'), el('div', 'row', button('', 'Back to the game', close))); }
  const report = () => `Vipera playtest, version ${VERSION} (${BUILD})\n` + D.notes.map(n => `\n${(ABOUT[n.kind] || ['Maze'])[0]}, ${dateName(n.day)} (day ${n.day}): ${RATE.find(x => x[0] === n.pick)?.[1] || 'Note'}${n.done ? '' : ' (not finished)'}\n${n.note ? '"' + n.note + '"\n' : ''}${n.kind === 'run' ? clock(n.ms) : `${short(n.ms)}${counted(n.kind) && n.moves !== undefined ? ', ' + big(n) : ''}, ${n.restarts || 0} restarts, ${n.hints} hints`}, ${n.screen}${n.path ? '\nsquares: ' + n.path : ''}${n.log ? '\nmoves: ' + n.log : ''}`).join('\n');
  function notes() {
    if (!D.notes.length) return sheet('small', title('Playtest notes', () => hub()), el('p', '', 'Nothing yet. After each daily, say how it was. The flag at the top of a daily reports a problem while you play.'), button('big', 'Got it', () => hub())); const t = area2(report(), 11, 'Your notes'), b = button('big', navigator.share && hosted ? 'Send' : 'Copy all notes', () => navigator.share && hosted ? navigator.share({ text: t.value }).catch(() => { }) : copy(t, b)); let sure = false; const wipe = button('', 'Clear notes', () => { if (!sure) { sure = true; wipe.textContent = 'Really clear them?'; return; } D.notes = []; store(); hub(); });
    sheet('share', title('Playtest notes', () => hub()), el('p', '', `Everything below is all that gets sent: ${D.notes.length === 1 ? 'one note' : D.notes.length + ' notes'}, your moves and your screen size.`), t, b, el('div', 'row', wipe, button('', 'Back', () => hub())));
  }

  $('.back').onclick = () => { app.unlock(); sfx.click(); back(); }; $('.flag').onclick = () => { app.unlock(); sfx.click(); flag(); }; $('.flag').classList.toggle('hide', !PLAYTEST); $('.redo').onclick = () => { app.unlock(); sfx.click(); if (now) begin('run', now.day, true); }; $('.ghost').onclick = () => { sfx.click(); setGhost(!D.ghost); };
  // Links: a friend's challenge
  function arrive() { const h = decodeURIComponent(location.hash.slice(1)); if (!h) return; const code = club.on && linkCode(h); if (!code && !run.decode(h)) return; try { history.replaceState(null, '', location.pathname + location.search); } catch { } if (code) { leaveGame(); app.home(); root.className = ''; club.open(code); } else receive(h); }
  addEventListener('hashchange', arrive);
  return { hub, begin, arrive, receive, get now() { return now; }, rv, D, tick, get panel() { return panel; }, stop: () => cancelAnimationFrame(raf), share, puzzle, today, streak, record, club };
}
