// The dailies: the hub, the puzzle screen, results, sharing, racing a friend, and playtest notes.
import * as C from './config.js';
import { COIL, BURROW, MAZE } from './dailydata.js';
import { GAMES } from './daygames.js';
import { RunView, clock } from './runview.js';
import { big, caption, card, lines, short } from './cards.js';
import * as run from './run.js';
import { BUILD, LAUNCH, PLAYTEST, REWARD, SCALES, TESTER } from './release.js';
import { TAU, box, dot, egg, head, snake, word } from './paint2d.js';
const DATA = { coil: COIL, burrow: BURROW, maze: MAZE }, DAYS = Math.min(COIL.length, BURROW.length, MAZE.length), KINDS = ['coil', 'burrow', 'maze', 'run'];
const ABOUT = { coil: ['Coil', 'Cover every square, eggs in order'], burrow: ['Burrow', 'Eat, grow, and find the way down'], maze: ['Maze', 'Out by the gate in the fewest turns'], run: ['Run', 'One lap of a planet, flat out'] };
const I = { back: 'M15 5l-7 7 7 7', flag: 'M6 21V4M6 5h11l-2.500 4L17 13H6', x: 'M6 6l12 12M18 6L6 18', undo: 'M8 7l-4 4 4 4M4 11h10a5.500 5.500 0 0 1 0 11h-3', again: 'M19 12a7 7 0 1 1-2.200-5.100M19 3v5h-5', hint: 'M9.500 18h5M10.500 21h3M8.500 15a6 6 0 1 1 7 0v0h-7z', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', ghost: 'M5 20V11a7 7 0 0 1 14 0v9l-2.300-1.800L14.300 20 12 18.200 9.700 20l-2.400-1.800zM9.500 11v.5M14.500 11v.5' };
const hosted = (() => { try { return self === top && !/claude|anthropic/.test(location.hostname); } catch { return false; } })(), SITE = hosted ? location.href.split('#')[0] : '';

export function dailies(app) {                               // app: { save, store, skin, view, sfx, rush, unlock, music, enter, leave, coins, el, reskin }
  const { save, store, el, sfx, view } = app, D = save.daily = { done: {}, scales: 0, name: '', tester: false, notes: [], corners: true, ghost: true, friends: {}, day: 0, ...save.daily };
  const root = document.getElementById('daily'), cv = root.querySelector('canvas'), g = cv.getContext('2d'), $ = q => root.querySelector(q), rv = new RunView(view, document.getElementById('labels')), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = n => { const s = document.createElement('span'); s.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`; return s.firstChild; };
  const button = (cls, kids, f, label) => { const b = el('button', cls, ...[kids].flat()); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = e => { app.unlock(); sfx.click(); f(e); }; return b; };
  const tester = () => PLAYTEST || D.tester, today = () => { if (!LAUNCH) return 1; const [y, m, d] = LAUNCH.split('-').map(Number), n = new Date(); return Math.floor((new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12) - new Date(y, m - 1, d, 12)) / 864e5 + 0.5) + 1; }, open = () => tester() ? DAYS : C.clamp(today(), 0, DAYS), upcoming = d => d > today() || !LAUNCH;
  const key = (k, d) => k + '.' + d, rec = (k, d) => D.done[key(k, d)];
  let now = null, raf = 0, prev = 0, area = null, kept = {}, W = 1, H = 1, dpr = 1, panel = null;

  // --- Panels: one card at a time over whatever is behind
  function sheet(cls, ...kids) { panel?.remove(); panel = el('div', 'sheet', el('div', 'card ' + cls, ...kids)); root.append(panel); root.classList.remove('hide'); panel.scrollTop = 0; return panel; }
  function shut() { panel?.remove(); panel = null; if (!now) root.classList.add('hide'); }
  const title = (t, close, ...more) => el('header', '', el('h2', '', t), ...more, button('icon', icon('x'), close, 'Close'));

  // --- The hub
  function hub() {
    leaveGame(); const max = open(), day = D.day = C.clamp(D.day || (LAUNCH ? Math.min(today(), max) : 1), 1, Math.max(1, max)); root.className = ''; app.music(0.75);
    if (!max) return sheet('hub', title('Dailies', shut), el('p', '', 'The first dailies open on ' + LAUNCH + '.'));
    const chips = el('div', 'days', ...Array.from({ length: max }, (_, i) => { const d = i + 1, n = KINDS.filter(k => rec(k, d)).length, b = button(d === day ? 'on' : '', [el('b', '', String(d)), el('i', '', ...KINDS.map(k => el('s', rec(k, d) ? 'on' : '')))], () => { D.day = d; store(); hub(); }, `Day ${d}, ${n} of 4 done`); b.setAttribute('aria-pressed', d === day); return b; }));
    const tiles = el('div', 'tiles', ...KINDS.map(k => { const r = rec(k, day), f = D.friends[key(k, day)], c = el('canvas'), b = button('tile ' + k, [c, el('b', '', ABOUT[k][0]), el('span', '', r ? k === 'run' ? 'Best ' + clock(r.best.ms) : `Done: ${big({ kind: k, ...r.first })}` : ABOUT[k][1])], () => begin(k, day)); if (r) b.append(el('em', '', '✓')); if (f) b.append(el('u', '', (f.name || 'A friend') + (k === 'run' ? ' is waiting: ' + clock(f.ms) : `: ${short(f.ms)}`))); preview(c, k, day); return b; }));
    const got = Math.min(SCALES, D.scales), won = save.owned.includes('dawn'), bar = el('div', 'scales', app.portrait('dawn'), el('div', '', el('b', '', won ? 'Dawn Adder is yours' : `${got} of ${SCALES} scales`), el('span', '', won ? "It's in the shop, ready to wear." : 'Each daily you finish is a scale. No rush: they never run out or reset.'), el('div', 'meter', Object.assign(el('i'), { style: `width:${got / SCALES * 100}%` }))));
    const paste = el('input', 'code'); paste.placeholder = "Paste a friend's code or link"; paste.setAttribute('aria-label', "A friend's code or link"); paste.oninput = () => { if (run.decode(paste.value)) receive(paste.value); };
    const test = tester() ? [el('div', 'lab', el('b', '', PLAYTEST ? `Playtest build: all ${DAYS} days are open` : 'You are a tester: upcoming days are open'), el('div', 'row', button('', D.notes.length ? `Playtest notes (${D.notes.length})` : 'Playtest notes', notes), button('', 'Invite a tester', invite)))] : [];
    const p = sheet('hub', title('Dailies', shut, el('span', 'pill', el('i', 'coin'), save.coins.toLocaleString('en-US'))), chips, tiles, bar, el('div', 'friend', el('b', '', 'Race a friend'), paste), ...test); const on = chips.querySelector('.on'); if (on) chips.scrollLeft = on.offsetLeft - chips.clientWidth / 2 + 24; return p;
  }
  // A small live picture of the actual puzzle
  function preview(c, k, day) {
    const w = 300, h = 200, q = 2; c.width = w * q; c.height = h * q; const b = c.getContext('2d'), quiet = { skin: app.skin(), sfx: {}, calm: true, ms: () => 0, begin() { }, won() { }, tip() { }, changed() { }, corners: () => true }; b.scale(q, q);
    if (k !== 'run') { const G = new GAMES[k](DATA[k][day - 1], quiet); G.layout(w, h, k === 'burrow' ? { x: 30, y: 46, w: 240, h: 146 } : { x: 30, y: 18, w: 240, h: 164 }); if (k === 'coil') G.t = 0.9; G.draw(b, 0, q); return; }
    const a = b.createLinearGradient(0, 0, 0, h), P = { 1: ['#0f2a3a', '#40e0ea', '#1b4152'], 3: ['#17143a', '#f2efff', '#8f8cb4'], 4: ['#1c5a5c', '#ffe48a', '#b88b5c'], 7: ['#3a56b4', '#6ab8f7', '#dcefff'], 8: ['#3b2468', '#e0a0ff', '#7a5a9c'], 9: ['#3a1220', '#ff7f3a', '#43323f'], 10: ['#c880c8', '#ff5fa6', '#ffcfe2'], 12: ['#1b1242', '#a98aff', '#463a8c'], 13: ['#2a8aa8', '#3cc6dc', '#ecce9e'], 15: ['#130a36', '#ca86ff', '#352b78'] }[run.worldOf(day)] || ['#3a2560', '#ffd23f', '#6a4f9a']; a.addColorStop(0, P[0]); a.addColorStop(1, P[1]); b.fillStyle = a; b.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) dot(b, (i * 97) % w, (i * 53) % 90, 1 + i % 3 * 0.5, '#ffffff90');
    dot(b, w / 2, 470, 360, P[0]); b.fillStyle = P[1]; b.beginPath(); b.moveTo(135, 110); b.lineTo(165, 110); b.lineTo(270, 205); b.lineTo(30, 205); b.fill(); b.fillStyle = P[2]; b.beginPath(); b.moveTo(138, 110); b.lineTo(162, 110); b.lineTo(255, 205); b.lineTo(45, 205); b.fill(); for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; b.strokeStyle = '#ffffff70'; b.lineWidth = 2; b.beginPath(); b.moveTo(w / 2 + Math.cos(t) * 120, 105 + Math.sin(t) * 80); b.lineTo(w / 2 + Math.cos(t) * 160, 105 + Math.sin(t) * 110); b.stroke(); }
    word(b, C.ARENAS[run.worldOf(day) - 1], w / 2, 26, 21, '#fff', 5); snake(b, [[150, 142], [140, 156], [158, 172], [146, 190], [150, 215]], 25, app.skin(), { t: 0.5, still: true, even: true, round: 12 });
  }

  // --- A round
  function begin(kind, day, quick = false) {
    shut(); const wasRun = now?.kind === 'run'; if (now && now.kind !== kind) leaveGame(); D.day = day; store(); root.classList.remove('hide'); root.className = kind; const friend = D.friends[key(kind, day)]; app.enter(); app.music(1); $('.name').replaceChildren(el('b', '', ABOUT[kind][0]), el('small', '', 'Day ' + day));
    if (kind === 'run') {
      const best = rec('run', day)?.best, from = friend ? { ...friend, steer: run.unpack(friend.steer), skin: C.SKINS.find(s => s.id === friend.skin) || app.skin() } : best ? { ms: best.ms, steer: run.unpack(best.steer), skin: app.skin(), name: '' } : null; now = { kind, day, ghost: from, friend: !!friend };
      const go = () => { rv.start({ day, skin: app.skin(), ghost: from, showGhost: D.ghost, quick, env: { sfx, rush: app.rush, calm, started() { }, finish: ran } }); paintGhost(); play(); };
      if (wasRun && rv.day === day) go(); else { app.curtain(C.ARENAS[run.worldOf(day) - 1], go); } bar(); return;
    }
    let G = kept[key(kind, day)]; if (!G || G.over) { const st = { ms: 0, going: false }, env = { skin: app.skin(), sfx, calm, ms: () => st.ms, begin() { st.going = true; }, won: () => solved(), tip: t => { $('.tip').textContent = t; }, changed: paint, corners: () => D.corners }; $('.tip').textContent = ''; now = { kind, day, st, friend: !!friend }; G = new GAMES[kind](DATA[kind][day - 1], env); G.st = st; kept[key(kind, day)] = G; } else { G.env.skin = app.skin(); G.tips(); }
    now = { kind, day, st: G.st, G, friend: !!friend }; bar(); size(); paint(); play();
  }
  function play() { cancelAnimationFrame(raf); prev = performance.now(); raf = requestAnimationFrame(frame); }
  function frame(t) { raf = requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.25, (t - prev) / 1000)); prev = t; tick(dt); }
  function tick(dt) { if (!now) return; if (now.kind === 'run') return rv.frame(dt); const { G, st } = now; if (st.going && !G.over && !panel) { st.ms += dt * 1000; } $('.time').textContent = short(st.ms); g.setTransform(dpr, 0, 0, dpr, 0, 0); G.draw(g, Math.min(dt, 0.05), dpr); }
  function leaveGame() { if (!now) return; cancelAnimationFrame(raf); const was = now.kind; now = null; if (was === 'run') rv.stop(); app.rush(0); app.leave(was === 'run'); }
  function size() { if (!now || now.kind === 'run') return; W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr; const r = $('.area').getBoundingClientRect(); now.G.layout(W, H, { x: r.x, y: r.y, w: r.width, h: r.height }); }
  addEventListener('resize', () => { size(); });
  function bar() {
    const b = $('.dbar'), k = now.kind; if (k === 'run') { b.replaceChildren(); return; } const G = () => now.G, act = (n, label, f) => button('act', [icon(n), label], f);
    const pad = k === 'burrow' ? [el('div', 'pad', ...[[3, 'up'], [2, 'left'], [1, 'down'], [0, 'right']].map(([d, n]) => { const x = el('button', 'p-' + n, icon(n)); x.type = 'button'; x.setAttribute('aria-label', n[0].toUpperCase() + n.slice(1)); x.onpointerdown = e => { e.preventDefault(); app.unlock(); G().key(d); }; x.onclick = e => { if (!e.detail) G().key(d); }; return x; }))] : [];
    const turn = k === 'maze' ? [Object.assign(button('act wide', D.corners ? 'Stops at every bend' : 'Rolls round bends', () => { D.corners = !D.corners; store(); bar(); }), { title: 'Try both and tell me which feels better' })] : [];
    b.replaceChildren(el('div', '', act('undo', 'Undo', () => G().undo()), act('hint', 'Hint', () => G().hint())), ...pad, ...turn, el('div', '', act('again', 'Restart', () => { G().reset(); paint(); })));
  }
  function paint() { if (!now?.G) return; $('.dinfo').replaceChildren(...now.G.info().map(([a, b]) => el('span', 'chip', a + ' ', el('b', '', String(b))))); }
  const at = e => [e.clientX, e.clientY]; let held = null;
  root.addEventListener('pointerdown', e => { if (!now || panel || e.target.closest('button, input, textarea')) return; app.unlock(); held = e.pointerId; try { root.setPointerCapture(e.pointerId); } catch { } now.kind === 'run' ? rv.down(e.clientX, e.pointerType === 'mouse') : now.G.down(...at(e)); });
  root.addEventListener('pointermove', e => { if (!now || panel) return; if (now.kind === 'run') { if (e.pointerType === 'mouse' || e.pointerId === held) rv.move(e.clientX, e.pointerType === 'mouse'); } else if (e.pointerId === held) for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) now.G.move(...at(x)); });
  for (const t of ['pointerup', 'pointercancel']) root.addEventListener(t, e => { if (e.pointerId !== held) return; held = null; if (now) now.kind === 'run' ? rv.up() : now.G.up(); });
  const KEY = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 };
  addEventListener('keydown', e => { if (!now || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.code === 'Escape') return panel ? now.kind === 'run' && rv.paused && resume() : back(); if (panel) return; const d = KEY[e.code]; if (d !== undefined) { e.preventDefault(); if (now.kind === 'run') { if (d === 0 || d === 2) rv.key(d ? 'l' : 'r', true); } else if (!e.repeat || now.kind !== 'maze') now.G.key(d); } else if (e.code === 'KeyZ' && now.G) now.G.undo(); else if (e.code === 'KeyR' && now.kind === 'run') begin('run', now.day, true); });
  addEventListener('keyup', e => { const d = KEY[e.code]; if (now?.kind === 'run' && (d === 0 || d === 2)) rv.key(d ? 'l' : 'r', false); });
  function back() { if (!now) return; if (now.kind === 'run' && !rv.told) return pause(); hub(); }
  function pause() { if (rv.paused || rv.me.s.done) return; rv.paused = true; app.rush(0.001); sheet('small', el('h2', '', 'Paused'), el('p', '', 'This attempt is on hold.'), button('big', 'Resume', resume), el('div', 'row', button('', 'Start again', () => begin('run', now.day, true)), button('', 'All dailies', hub))); }
  function resume() { shut(); rv.paused = false; rv.wait = 0.66; rv.count = 1; prev = performance.now(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && now?.kind === 'run' && !panel) pause(); });
  function paintGhost() { const b = $('.ghost'); b.classList.toggle('hide', !now?.ghost); if (!now?.ghost) return; b.setAttribute('aria-pressed', D.ghost); b.replaceChildren(icon('ghost'), `${now.friend ? now.ghost.name || 'Friend' : 'My best'}: ${D.ghost ? 'shown' : 'hidden'}`); }

  // --- Finishing
  function record(kind, day, r) {
    const id = key(kind, day), old = D.done[id], better = !old || (kind === 'run' || kind === 'coil' ? r.ms < old.best.ms : r.moves < old.best.moves || r.moves === old.best.moves && r.ms < old.best.ms); let gift = null;
    if (!old) { save.coins += REWARD; D.scales++; gift = { coins: REWARD, scales: 1, skin: false }; if (D.scales >= SCALES && !save.owned.includes('dawn')) { save.owned.push('dawn'); gift.skin = true; } }
    const slim = { ...r, steer: r.steer && run.pack(r.steer) }; D.done[id] = { first: old ? old.first : { ...slim, steer: undefined }, best: better ? slim : old.best, tries: (old?.tries || 0) + 1 }; store(); app.coins(); return { better: better && !!old, gift, tries: D.done[id].tries, best: D.done[id].best };
  }
  function solved() { const { kind, day, G, st } = now, r = { kind, day, ms: Math.round(st.ms), ...G.result(), hints: G.hints }; done(r, record(kind, day, r)); }
  function ran(s) { const r = { kind: 'run', day: now.day, ms: s.ms, steer: s.steer, bumps: s.bumps.length, top: s.bestTop, shaves: s.shaves, bites: s.food.size }; done(r, record('run', now.day, r)); }
  function done(r, o) {
    const id = key(r.kind, r.day), f = D.friends[id], who = f?.name || 'Your friend', mine = r.kind === 'run' || r.kind === 'coil' ? r.ms : [r.moves, r.ms], beat = f && (Array.isArray(mine) ? r.moves < f.moves || r.moves === f.moves && r.ms < f.ms : r.ms < f.ms), next = KINDS.find(k => !rec(k, r.day));
    const head = f ? beat ? `You beat ${who}!` : `${who} is still ahead` : { coil: 'All coiled up!', burrow: 'Down the hole!', maze: 'Out of the maze!', run: o.better ? 'New best!' : 'Finished!' }[r.kind];
    const vs = f ? el('p', 'vs', r.kind === 'run' ? `${(Math.abs(r.ms - f.ms) / 1000).toFixed(3)} s ${beat ? 'in front of' : 'behind'} their ${clock(f.ms)}` : r.kind === 'coil' ? `Their time was ${short(f.ms)}` : `They took ${f.moves} ${r.kind === 'maze' ? 'turns' : 'moves'} and ${short(f.ms)}`) : '';
    const note = r.kind === 'run' ? [`${r.bumps ? r.bumps + (r.bumps > 1 ? ' bumps' : ' bump') : 'No bumps'}${r.shaves ? `, ${r.shaves} close ${r.shaves === 1 ? 'call' : 'calls'}` : ''}${r.top ? `, top speed held for ${(r.top / 120).toFixed(1)} s` : ''}.`, o.tries > 1 && !o.better ? ` Your best is ${clock(o.best.ms)}.` : ''].join('') : lines(r)[0] + '.';
    const gift = o.gift ? [el('div', 'gift', el('span', '', el('i', 'coin'), '+' + o.gift.coins), el('span', '', '+1 scale'), ...(o.gift.skin ? [el('span', 'new', 'Dawn Adder unlocked!')] : []))] : [];
    sheet('done', el('h2', '', head), el('div', 'big num', big(r)), vs, el('p', '', note), ...gift, button('big', 'Share', () => share(r)), el('div', 'row', button('sun', r.kind === 'run' ? 'Send my ghost' : 'Challenge a friend', () => challenge(r)), button('', r.kind === 'run' ? 'Run again' : 'Play again', () => begin(r.kind, r.day, true)), next ? button('', 'Next: ' + ABOUT[next][0], () => begin(next, r.day)) : button('', 'All dailies', hub)), ...(tester() ? [rate(r.kind, r.day, r)] : []), next ? button('link', 'All dailies', hub) : '');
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
    const make = () => { const c = run.encode({ kind: r.kind, day: r.day, name: nm.value, skin: app.skin().id, steer: r.steer, ms: r.ms, moves: r.moves || 0 }); return hosted ? SITE + '#' + c : c; }, t = area2(make(), 4, 'Challenge code'); nm.oninput = () => { D.name = nm.value; store(); t.value = make(); };
    const b = button('big', navigator.share && hosted ? 'Send' : hosted ? 'Copy the link' : 'Copy the code', () => navigator.share && hosted ? navigator.share({ text: `Beat my ${ABOUT[r.kind][0]}: ${big(r)}`, url: t.value }).catch(() => { }) : copy(t, b));
    sheet('share', title(r.kind === 'run' ? 'Send my ghost' : 'Challenge a friend', () => back2(r)), el('p', '', r.kind === 'run' ? `Your whole run, ${clock(r.ms)}, is inside this ${hosted ? 'link' : 'code'}. They race it exactly as you drove it.` : `They play the same puzzle and try to beat ${big(r)}${r.kind === 'coil' ? '' : ' in ' + short(r.ms)}.`), nm, t, b, el('p', 'fine', hosted ? 'Nothing is stored online. The name is only in this link.' : 'Your friend pastes it into Dailies, under Race a friend.'), el('div', 'row', button('', 'Back', () => back2(r))));
  }
  function receive(text) {
    const c = run.decode(text); if (!c) return false; if (c.day > open()) { sheet('small', el('h2', '', 'Not out yet'), el('p', '', `That's day ${c.day}, which hasn't opened. Try the link again when it does.`), button('big', 'All dailies', hub)); return true; } leaveGame();
    const f = { name: c.name, ms: c.ms, moves: c.moves, skin: c.skin, steer: c.steer && run.pack(c.steer) }; D.friends[key(c.kind, c.day)] = f; D.day = c.day; store(); const who = c.name || 'A friend', isRun = c.kind === 'run', seen = button('', D.ghost ? 'Ghost: shown' : 'Ghost: hidden', () => { D.ghost = !D.ghost; store(); seen.textContent = D.ghost ? 'Ghost: shown' : 'Ghost: hidden'; seen.setAttribute('aria-pressed', D.ghost); });
    sheet('small', el('h2', '', who + (isRun ? ' wants a race' : ' has a challenge')), el('p', '', `Daily ${ABOUT[c.kind][0]}, day ${c.day}. ${isRun ? 'Same track, same snake, no upgrades.' : 'Same puzzle for both of you.'}`), el('div', 'big num', isRun ? clock(c.ms) : c.kind === 'coil' ? short(c.ms) : `${c.moves} in ${short(c.ms)}`), button('big', isRun ? 'Race' : 'Play', () => begin(c.kind, c.day)), el('div', 'row', ...(isRun ? [seen] : []), button('', 'Not now', hub))); return true;
  }

  // --- Playtest notes: kept on this device until the tester copies them out
  const RATE = [['good', 'Good'], ['easy', 'Too easy'], ['hard', 'Too hard'], ['broken', "Something's broken"]];
  function rate(kind, day, r, preset) {
    const note = el('textarea', 'code'); note.rows = 2; note.placeholder = 'Anything to add? (optional)'; note.setAttribute('aria-label', 'Your note'); let pick = preset || null; const out = el('p', 'fine', ''), put = button('sun', 'Save note', () => { const G = kept[key(kind, day)]; D.notes.push({ kind, day, pick, note: note.value.trim().slice(0, 600), ms: r?.ms ?? Math.round(now?.st?.ms || 0), done: !!r, moves: r?.moves, hints: r?.hints ?? G?.hints ?? 0, log: kind === 'run' ? r ? run.pack(r.steer) : '' : (G?.log || []).join(' ').slice(-1500), path: kind === 'coil' && G ? G.path.join(' ') : '', screen: `${innerWidth}x${innerHeight} ${navigator.maxTouchPoints ? 'touch' : 'mouse'}` }); store(); box2.replaceChildren(el('p', 'ok', 'Saved. Find it under Playtest notes.')); });
    const more = el('div', pick ? '' : 'hide', note, put), chips = el('div', 'chips', ...RATE.map(([id, n]) => { const b = button(pick === id ? 'on' : '', n, () => { pick = id; for (const x of chips.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } more.classList.remove('hide'); }); return b; })), box2 = el('div', 'rate', el('b', '', `Playtest: how was ${ABOUT[kind][0]} ${day}?`), chips, more, out); return box2;
  }
  function flag() { if (!now) return; if (now.kind === 'run') { rv.paused = true; app.rush(0.001); } const { kind, day } = now, close = () => { shut(); if (now?.kind === 'run') { panel = null; if (!rv.me.s.done) resume(); else rv.paused = false; } prev = performance.now(); }; sheet('small', title('Playtest note', close), rate(kind, day, null, 'broken'), el('div', 'row', button('', 'Back to the game', close))); }
  const report = () => `Vipera playtest, build ${BUILD}\n` + D.notes.map(n => `\n${ABOUT[n.kind][0]} day ${n.day}: ${RATE.find(x => x[0] === n.pick)?.[1] || 'Note'}${n.done ? '' : ' (not finished)'}\n${n.note ? '"' + n.note + '"\n' : ''}${n.kind === 'run' ? clock(n.ms) : `${short(n.ms)}${n.moves ? ', ' + n.moves + ' moves' : ''}, ${n.hints} hints`}, ${n.screen}${n.path ? '\nsquares: ' + n.path : ''}${n.log ? '\nmoves: ' + n.log : ''}`).join('\n');
  function notes() {
    if (!D.notes.length) return sheet('small', title('Playtest notes', hub), el('p', '', 'Nothing yet. After each daily, say how it was. The flag at the top of a daily reports a problem while you play.'), button('big', 'Got it', hub)); const t = area2(report(), 11, 'Your notes'), b = button('big', navigator.share && hosted ? 'Send' : 'Copy all notes', () => navigator.share && hosted ? navigator.share({ text: t.value }).catch(() => { }) : copy(t, b)); let sure = false; const wipe = button('', 'Clear notes', () => { if (!sure) { sure = true; wipe.textContent = 'Really clear them?'; return; } D.notes = []; store(); hub(); });
    sheet('share', title('Playtest notes', hub), el('p', '', `Everything below is all that gets sent: ${D.notes.length === 1 ? 'one note' : D.notes.length + ' notes'}, your moves and your screen size.`), t, b, el('div', 'row', wipe, button('', 'Back', hub)));
  }
  function invite() { const link = SITE + '#tester=' + TESTER, t = hosted ? area2(link, 2, 'Tester link') : '', b = hosted ? button('big', 'Copy the link', () => copy(t, b)) : button('big', 'Got it', hub); sheet('small', title('Invite a tester', hub), el('p', '', hosted ? 'Anyone who opens this link keeps early access to upcoming days on that device, and can leave you notes.' : 'Once the game is on its own site, this makes a link that opens upcoming days for the friends and family you send it to. Here, anyone you share this page with already sees every day.'), t, b, hosted ? el('p', 'fine', "It isn't a password: whoever has the link gets in.") : ''); }

  $('.back').onclick = () => { app.unlock(); sfx.click(); back(); }; $('.flag').onclick = () => { app.unlock(); sfx.click(); flag(); }; $('.flag').classList.toggle('hide', !tester()); $('.redo').onclick = () => { app.unlock(); sfx.click(); if (now) begin('run', now.day, true); }; $('.ghost').onclick = () => { sfx.click(); D.ghost = rv.showGhost = !D.ghost; store(); paintGhost(); };
  // Links: a friend's challenge, or a tester's invitation
  function arrive() { const h = decodeURIComponent(location.hash.slice(1)); if (!h) return; const t = /tester=([\w-]+)/.exec(h); if (t && t[1] === TESTER) { D.tester = true; store(); $('.flag').classList.remove('hide'); } if (t || run.decode(h)) { try { history.replaceState(null, '', location.pathname + location.search); } catch { } } if (run.decode(h)) receive(h); else if (t && D.tester) hub(); }
  addEventListener('hashchange', arrive);
  return { hub, begin, arrive, receive, get now() { return now; }, rv, D, tick, get panel() { return panel; }, stop: () => cancelAnimationFrame(raf), share, DATA };
}
