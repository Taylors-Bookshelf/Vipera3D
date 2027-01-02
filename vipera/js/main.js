// Game flow, controls, HUD, shop, tweaks and saving.
import * as C from './config.js';
import { Match, buildTerrain, along, cross, dot, tangent, arc } from './sim.js';
import { View, POWER_COLOR } from './view.js';
import { sfx, unlock, setSound, music, prepare, sound } from './audio.js';
import { dailies } from './daily.js';
import { BUILD, UNLOCK, VERSION } from './release.js';
const num = n => n.toLocaleString('en-US');
const $ = id => document.getElementById(id), show = (id, on = true) => $(id).classList.toggle('hide', !on);
const text = (id, t) => { const e = $(id); if (e.textContent !== String(t)) e.textContent = t; };

// --- Save ----------------------------------------------------------------------------------
const KEY = 'vipera3d.save', fresh = { coins: 0, beat: 0, level: 1, up: Object.fromEntries(Object.keys(C.UPGRADES).map(k => [k, 0])), owned: ['emerald'], skin: 'emerald', food: 'bugs', foods: ['bugs'], perks: {}, volume: 70, muted: false, music: 60, musicMuted: false, played: 0, tweaks: { ...C.TWEAKS }, tv: C.TWEAKS_VERSION };
let save = structuredClone(fresh);
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) save = { ...save, ...s, up: { ...save.up, ...s.up }, tweaks: { ...save.tweaks, ...s.tweaks }, tv: C.TWEAKS_VERSION };
  if (s && (s.tv || 1) < C.TWEAKS_VERSION) for (const k in C.OLD_TWEAKS) if (C.OLD_TWEAKS[k].includes(save.tweaks[k])) save.tweaks[k] = C.TWEAKS[k];
  for (const k of C.GONE_TWEAKS) delete save.tweaks[k];
  // Saves from before there were 45 levels: each of the 15 arenas counts as the three levels that replaced it. The food look used to be a tweak.
  if (s && s.beat === undefined) { save.beat = (C.clamp(s.unlocked || 1, 1, 15) - 1) * C.EACH; save.level = save.beat + 1; save.food = 'bugs'; } } catch { }
const T = C.TUNE, tuned = () => Object.assign(T, save.master ? save.tweaks : C.TWEAKS); tuned();              // the live numbers the whole game reads. Tweaks only count on a device where they've been opened (see below)
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
const reached = () => trial.reach || Math.min(C.LEVELS, save.beat + 1), worldName = n => C.ARENAS[C.worldOf(n) - 1], landOf = n => buildTerrain(C.worldOf(n), (n - 1) % C.EACH);
const skin = () => C.SKINS.find(s => s.id === save.skin) || C.SKINS[0];

// --- State ---------------------------------------------------------------------------------
const view = new View($('gl')), lab = $('labels'), g2 = lab.getContext('2d');
let W = 1, H = 1, dpr = 1, phone = false, mode = 'menu', match, test = false, clock = 0, over = 0, floats = [], sayT = 0, lastTick = 0, intro = 0, hitstop = 0, hold = false;
function resize() { W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); phone = Math.min(W, H) < 560; lab.width = W * dpr; lab.height = H * dpr; view.resize(W, H); match?.setAspect(W / H); makeRoom(); }
addEventListener('resize', resize);

// Building a planet takes a moment, so a curtain names it while it's put together. A planet already on show starts at once.
let loading = 0;
function travel(stage, f) {
  if (view.arena === C.worldOf(stage) && view.land === landOf(stage)) return f(); if (loading) return; loading = 1; text('load', worldName(stage) + '…'); show('load');
  setTimeout(() => { f(); view.update(match, 0.001, clock); loading = 0; show('load', false); prev = performance.now(); }, 60);
}
const trial = { skin: null, up: null, safe: false, reach: 0 };       // the Tweaks panel's loaner snake: test rounds only, never saved
// Trying something the shop or the rules don't give you turns the round you're in into a test round.
function makeTest() { if (test || mode === 'menu') return; test = true; show('testing'); }
const tune = back => music(mode !== 'menu' && match.phase === 'boss' && !match.result ? 'boss' : 'world', back);
// Every round opens with a card: the world, the level and its boss. The clock and the snakes wait until it has gone. A tap moves on
// once it has been up long enough to read.
const INTRO = 3.2, SWOOP = 1.1;
function greet(stage) { text('gWorld', worldName(stage)); text('gLevel', 'Level ' + stage); text('gBoss', num(match.bossLevel())); $('greet').classList.add('on'); }
function greeted() { if (intro > SWOOP) match.freeze = intro = SWOOP; $('greet').classList.remove('on'); if (teach) say('Hold and drag to steer', 'Green numbers are food. Red numbers eat you.', 3.6); }
let teach = false;
function start(stage, isTest = false) {
  if (!isTest) save.level = stage; test = isTest || stage > save.beat + 1; mode = 'play'; floats = []; stick = null; over = 0; lastTick = 0; hitstop = 0; hold = false;
  match = new Match({ stage, upgrades: test && trial.up || save.up, skin: test && trial.skin || skin(), aspect: W / H }); smashed = false; if (save.perks.shield) match.player.power.armor = C.SHIELD_START + INTRO;
  view.setMatch(match); match.freeze = intro = INTRO; view.zoom = 3.2;
  for (const s of ['menu', 'result', 'shop', 'pause', 'levels', 'soundPop']) show(s, false); closeTweaks(); show('hud'); show('bossbar', false); show('testing', test); tune(1);
  teach = save.played < 3; sayT = 0; $('say').classList.remove('on'); greet(stage);
  if (!test) { save.played++; store(); }
}
function menu() {
  mode = 'menu'; hold = false; for (const s of ['hud', 'result', 'pause', 'shop', 'levels']) show(s, false); closeTweaks(); show('menu');
  match = new Match({ stage: save.level, skin: skin(), aspect: W / H, autoplay: true }); view.setMatch(match); view.zoom = W > H ? 2.5 : 2; paintMenu(); tune(0.75);
}
function paintMenu() {
  save.level = C.clamp(save.level, 1, C.LEVELS); text('bank', num(save.coins));
}
function say(t, sub = '', time = 1.6) { const e = $('say'); e.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } e.classList.add('on'); sayT = time; }

// --- Controls: floating stick anywhere, or arrow keys / WASD -------------------------------
let stick = null; const keys = {};
lab.parentElement.addEventListener('pointerdown', e => { unlock(); if (mode !== 'play' || stick) return; if (intro > SWOOP && intro < INTRO - 1) greeted(); stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, max: T.stick * (e.pointerType === 'mouse' ? Math.min(C.STICK.mouse, Math.min(W, H) * 0.22) : C.STICK.touch) }; try { $('gl').setPointerCapture(e.pointerId); } catch { } e.preventDefault(); });
addEventListener('pointermove', e => {
  if (!stick || e.pointerId !== stick.id) return; stick.x = e.clientX; stick.y = e.clientY;
  const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy), max = stick.max; if (d > max) { stick.x0 += dx * (1 - max / d); stick.y0 += dy * (1 - max / d); }   // the base trails the thumb
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (stick && e.pointerId === stick.id) stick = null; });
const KEYS = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, unlock, true);
addEventListener('keydown', e => { if (KEYS[e.code] && e.target.type !== 'range') { keys[e.code] = 1; if (mode === 'play') e.preventDefault(); } if (e.code === 'Escape') !$('soundPop').classList.contains('hide') ? soundPop(false) : tweaking() ? closeTweaks() : mode === 'play' ? pause() : mode === 'paused' && resume(); });
addEventListener('keyup', e => { delete keys[e.code]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
addEventListener('contextmenu', e => e.preventDefault());
let keyHeld = 0;                                           // a tapped key nudges, a held one turns fully
function steerPlayer(dt) {
  const K = C.STICK, s = match.player; let x = 0, y = 0, push = 1;
  if (stick) { x = stick.x - stick.x0; y = stick.y0 - stick.y; const t = (Math.hypot(x, y) - K.dead) / (stick.max * 0.94 - K.dead); if (t < 0) x = y = 0; push = C.lerp(K.gentle, 1, Math.min(1, t) ** K.curve); }
  if (!x && !y) { for (const k in keys) { x += KEYS[k][0]; y += KEYS[k][1]; } if (x || y) push = C.lerp(0.3, 1, Math.min(1, keyHeld += dt / K.keyTime)); else keyHeld = 0; }
  if (!x && !y) { s.dir = null; return; }
  s.push = push;
  const r = cross(s.up, s.p); s.dir = tangent([0, 1, 2].map(k => r[k] * x + s.up[k] * y), s.p);
}

// --- Events from the rules → sound, particles, messages --------------------------------------
function float(p, alt, t, color, size = 22) { floats.push({ p: [...p], alt, t, color, size, age: 0 }); }
let gain = 0, gainT = 0, smashed = false;
function react() {
  const me = match.player, live = mode === 'play' || mode === 'over', near = s => view.project(s.p, s.alt + 1);
  for (const e of match.events) {
    const mine = live && (e.s === me || e.a === me), on = (e.s || e.a) && near(e.b || e.s || e.a);
    if (e.type === 'food' || e.type === 'drop') { if (live) { for (let i = 0; i < 3; i++) view.spark(me.p, me.alt + me.r, e.type === 'food' ? '#eafff4' : view.meats(me.skin)[0]); sfx[e.type](); gain++; gainT = 0.45; } }
    else if (e.type === 'bite' || e.type === 'kill') {
      if (on) view.burst(e.a.p, e.a.alt, e.b.skin.colors, e.type === 'kill' ? 26 : Math.min(18, 5 + e.lost), 8 + e.a.r * 2);
      if (on) { view.ring(e.b.p, 3 + e.b.r * (e.type === 'kill' ? 4 : 2), e.type === 'kill' ? '#ffd76a' : '#ffffff', e.b.alt + 0.3); }
      if (!live) continue;
      if (e.b === me) { sfx.hurt(); view.shake = 1; if (navigator.vibrate) try { navigator.vibrate(e.type === 'kill' ? 120 : 40); } catch { } if (e.type === 'bite') float(me.p, 3, '−' + e.lost, '#ff5b4d', 30); }
      else if (mine) { sfx[e.type](); if (e.type === 'kill' || e.lost > 5) { view.shake = Math.max(view.shake, 0.5); hitstop = 0.05; float(e.b.p, 3, e.type === 'kill' ? (e.b.boss ? 'Boss down!' : 'Ate ' + e.b.name + '!') : 'Chomp! ' + e.lost, '#ffd23f', 24); } }
      if (e.ram && e.b === me) say('Grazed!', 'The boss is dazed. Go for its rattle.', 2);
      if (e.type === 'bite' && e.b.boss && e.lost >= 3) say('Boss bitten!', 'Eat the pieces and go again.', 1.6);
    }
    else if (e.type === 'block') { if (live && e.s === me && me.power.armor > 0) { sfx.bounce(); float(me.p, 5 + me.r * 3, 'Blocked!', POWER_COLOR.armor, 24); view.ring(me.p, 5 + me.r * 3, POWER_COLOR.armor); } }
    else if (e.type === 'bounce') { if (mine) { sfx.bounce(); view.shake = Math.max(view.shake, 0.35); } if (on) view.burst(e.s.p, e.s.alt, ['#ffffff', '#ffe9a8'], 6, 6); }
    else if (e.type === 'smash') { view.smash(e.o); if (near({ p: e.o.c, alt: 0 })) { view.burst(e.o.c, 0.6, [view.landing, '#ffffff', '#c9b8a0'], 22, 12); view.ring(e.o.c, 4 + e.o.size, view.landing); } if (mine) { sfx.smash(); view.shake = Math.max(view.shake, 0.4); if (!smashed) { smashed = true; say('Smash!', "You're big enough to flatten the smaller things now.", 2.2); } } }
    else if (e.type === 'land') { if (mine) sfx.land(); if (on) { view.burst(e.s.p, 0, [view.landing, '#ffffff'], 10, 6); view.ring(e.s.p, 3 + e.s.r * 2, view.landing); } }
    else if (e.type === 'power') { if (mine) { sfx[e.kind](); float(me.p, 4, { speed: 'Speed!', armor: 'Armor!', magnet: 'Magnet!' }[e.kind], POWER_COLOR[e.kind], 26); } if (on) view.burst(e.s.p, 0, [POWER_COLOR[e.kind], '#ffffff'], 14, 9); if (on) view.ring(e.s.p, 6 + e.s.r * 2, POWER_COLOR[e.kind]); }
    else if (e.type === 'powerEnd') { if (live) sfx.powerEnd(); }
    else if (e.type === 'poof') { if (near(e.s)) view.burst(e.s.p, 0, [e.s.skin.colors[0], '#ffffff'], 16, 8); }
    else if (live && e.type === 'boss') { sfx.boss(); music('boss', 1, 0.9); view.shake = 1; show('bossbar'); say('Final showdown', match.player.level > match.boss.level ? 'You are bigger. Catch it and eat it!' : 'Dodge the charge, snap off its rattle, outgrow it, then eat it.', 4.2); }
    else if (live && (e.type === 'windup' || e.type === 'charge')) sfx[e.type]();
    else if (live && (e.type === 'victory' || e.type === 'defeat')) { sfx[e.type](); music(null); over = e.type === 'victory' ? 1.7 : 1.3; mode = 'over'; stick = null; bank(); }
  }
  match.events.length = 0;
}
let news = '';
function bank() {
  const r = match.result; news = ''; if (test) return; save.coins += r.coins;
  if (r.won && match.stage === save.beat + 1) {
    const n = ++save.beat + 1, w = C.worldOf(n); if (n > C.LEVELS) news = "That's all 45 levels. You did it!";
    else {
      const game = Object.keys(UNLOCK).find(k => UNLOCK[k] === n), s = C.SKINS.filter(s => s.arena === w).map(s => s.name), first = n === C.firstOf(w);
      news = [first ? 'New world: ' + C.ARENAS[w - 1] + '.' : '', first && s.length ? 'New skin in the shop: ' + s.join(', ') + '.' : '', game ? game[0].toUpperCase() + game.slice(1) + ' is now open in Daily Games.' : ''].filter(Boolean).join(' ');
    }
  }
  if (r.won) save.level = Math.min(C.LEVELS, match.stage + 1);
  store();
}
function results() {
  const r = match.result; show('hud', false); show('result'); closeTweaks(); tune(0.7);
  const why0 = { killed: ['Level ' + match.stage + ' cleared!', 'You took down the boss in ' + Math.ceil(r.time) + (r.time > 1 ? ' seconds.' : ' second.')], outgrew: ['Level ' + match.stage + ' cleared!', 'You ended up bigger than the boss. Take its head next time for up to double the bounty.'],
    eaten: ['Eaten!', (r.killer ? r.killer.name : 'A rival') + ' got you, at size ' + (r.killer?.level || '?') + '.'], outgrown: ['So close!', (r.leader?.name || 'A rival') + ' finished bigger, at size ' + (r.leader?.level || '?') + '. Be the biggest at 0:00 to face the boss.'],
    boss: ['The boss got you', 'Wait for the charge, sidestep, then go for its rattle.'], time: ['Out of time', 'The boss was still bigger than you.'] }[r.why];
  if (r.rank === 1 && r.why === 'outgrown') why0[0] = 'Time!';
  text('resT', why0[0]); text('resP', why0[1] + (news ? ' ' + news : '') + (test ? ' Test round: nothing was saved.' : ''));
  const boxes = [['Biggest size', r.level], ['Snakes eaten', r.kills]]; if (!r.won && match.phase === 'hunt') boxes.splice(1, 0, ['Place', '#' + r.rank]);
  const extra = r.coins - r.loot - r.bounty, why = [[r.loot, 'snake pieces'], [r.bounty, 'boss bounty'], [extra, 'Trophy hunter']].filter(x => x[0] > 0);
  $('earn').replaceChildren(el('div', 'num', el('i', 'coin'), (r.coins ? '+' : '') + num(r.coins)), el('small', '', r.coins ? why.map(([n, t]) => num(n) + ' ' + t).join(' + ') : 'Bite snakes and eat the pieces to earn coins.'));
  $('resN').replaceChildren(...boxes.map(([k, v]) => { const d = document.createElement('div'), b = document.createElement('span'); b.className = 'num'; b.textContent = v; d.append(b, k); return d; }));
  $('again').textContent = r.won && !test && match.stage < C.LEVELS ? 'Next level' : 'Play again';
}

// --- HUD -----------------------------------------------------------------------------------
const POWER_ICON = { speed: 'M13.800 2 5 13.500h5.400L9 22l9.500-12.200h-5.600z', armor: 'M12 2l8 2.800v6.700c0 5-3.400 8.700-8 10.500-4.600-1.800-8-5.500-8-10.500V4.800z', magnet: 'M4 3h5v8.500a3 3 0 0 0 6 0V3h5v8.500a8 8 0 0 1-16 0z' };
let slowHud = 0;
// The last 20 seconds are counted in big numbers under the time bar. The last 10 are bigger still, and the screen gets a red edge.
let counted = 0;
function countdown(n, boss) {
  if (n === counted) return; counted = n; const h = $('hud').classList; h.toggle('soon', n > 0); h.toggle('final', n > 0 && n <= 10); h.toggle('showdown', boss); if (!n) return;
  text('count', n); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('count').animate?.([{ transform: `scale(${n <= 10 ? 1.3 : 1.12})` }, { transform: 'none' }], { duration: n <= 10 ? 380 : 260, easing: 'ease-out' });
}
function hud(dt) {
  const m = match, me = m.player, boss = m.phase === 'boss', total = boss ? m.bossTime : m.huntTime, t = Math.max(0, m.time);
  text('lvlN', me.level); $('fill').style.transform = `scaleX(${t / total})`; text('clock', Math.floor(Math.ceil(t) / 60) + ':' + String(Math.ceil(t) % 60).padStart(2, '0')); $('bar').classList.toggle('low', t <= 10); $('bar').classList.toggle('boss', boss);
  countdown(mode === 'play' && m.freeze <= 0 && t > 0 && t <= 20 ? Math.ceil(t) : 0, boss);
  if (mode === 'play' && t <= 10 && t > 0 && Math.ceil(t) !== lastTick && m.freeze <= 0) { lastTick = Math.ceil(t); sfx.tick(); if (lastTick === 10 && !boss) { const lead = m.leader === me; say(lead ? 'You lead!' : '10 seconds!', lead ? 'Hold on to meet the boss.' : m.leader.name + ' is ahead by ' + (m.leader.level - me.level) + '.', 2); } }
  if (boss) { const b = m.boss, top = Math.max(b.full, b.level, me.level); text('bosstext', `Boss ${b.alive ? b.level : 0} · You ${me.level}`); $('bossfill').style.width = (b.alive ? b.level / top * 100 : 0) + '%'; $('youmark').style.left = me.level / top * 100 + '%'; }
  const pw = $('power'), on = C.POWERS.filter(k => me.power[k] > 0 && me.power[k] < 1e3); if (pw.dataset.k !== on.join()) { pw.dataset.k = on.join(); pw.replaceChildren(...on.map(k => { const d = document.createElement('div'), n = document.createElement('span'), i = document.createElement('i'); i.style.background = POWER_COLOR[k]; d.style.setProperty('--c', POWER_COLOR[k]); d.innerHTML = `<svg viewBox="0 0 24 24"><path d="${POWER_ICON[k]}"/></svg>`; d.append(n, i); return d; })); }
  on.forEach((k, i) => { const d = pw.children[i]; d.children[1].textContent = Math.ceil(me.power[k]); d.classList.toggle('low', me.power[k] < 3); d.lastChild.style.transform = `scaleX(${me.power[k] / me.powerTime})`; });
  if ((slowHud -= dt) <= 0) {
    slowHud = 0.25; const n = phone ? 3 : 5, list = m.ranking.slice(0, n).map((s, i) => [i + 1, s]), i = m.ranking.indexOf(me); if (i >= n) list.push([i + 1, me]);
    $('board').classList.toggle('hide', boss); $('board').replaceChildren(...list.map(([k, s]) => { const li = document.createElement('li'); if (s === me) li.className = 'me'; for (const v of [k, s.name, s.level]) { const x = document.createElement('span'); x.textContent = v; li.append(x); } return li; }));
  }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').classList.remove('on');
  if (gainT > 0 && (gainT -= dt) <= 0) { if (gain > 1 && me.alive) float(me.p, me.r * 2 + 2, '+' + gain, '#ffffff', 18 + Math.min(12, gain / 3)); gain = 0; }
}
function outlined(t, x, y, size, color, weight = 0.26) { g2.font = `${size}px "Lilita One", Nunito, sans-serif`; g2.lineWidth = size * weight; g2.strokeStyle = '#11323c'; g2.strokeText(t, x, y); g2.fillStyle = color; g2.fillText(t, x, y); }
function overlay(dt) {
  g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.clearRect(0, 0, W, H); g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round';
  const m = match, me = m.player, big = phone ? 1.12 : 1;
  if (mode !== 'menu') {
    for (const s of m.snakes) {
      if (!s.alive) continue; const q = view.project(along(s.p, tangent(view.camUp, s.p), s.r * 1.7), s.alt + s.r); if (!q || q[0] < -60 || q[0] > W + 60 || q[1] < -40 || q[1] > H + 60) continue;
      const size = Math.min(34, 19 + s.r * 3.6) * big, x = q[0], y = q[1] - size * 0.7, color = s === me ? '#ffffff' : s.level < me.level ? '#4dff7e' : s.level > me.level ? '#ff5a4a' : '#ffd23f';
      outlined(s.level, x, y, size, color);
      if (s !== me && !s.boss) { g2.font = `900 ${12 * big}px Nunito, sans-serif`; g2.lineWidth = 3.5; g2.strokeText(s.name, x, y - size * 0.82); g2.fillStyle = '#fff'; g2.fillText(s.name, x, y - size * 0.82); }
      if (s === m.leader && m.phase === 'hunt') { const c = size * 0.52, cy = y - size * (s === me ? 0.95 : 1.45); g2.beginPath(); g2.moveTo(x - c, cy + c * 0.55); for (const [a, b] of [[-1, -0.6], [-0.45, 0], [0, -0.9], [0.45, 0], [1, -0.6], [1, 0.55]]) g2.lineTo(x + a * c, cy + b * c); g2.closePath(); g2.lineWidth = 5; g2.strokeStyle = '#11323c'; g2.stroke(); g2.fillStyle = '#ffd23f'; g2.fill(); }
    }
    const b = m.boss;                                       // arrow to the boss when it's off screen
    if (b && b.alive && me.alive) { const q = view.project(b.p, b.alt); if (!q || q[0] < 0 || q[0] > W || q[1] < 0 || q[1] > H) { const d = tangent(b.p, me.p), x = dot(d, cross(me.up, me.p)), y = -dot(d, me.up), k = Math.min((W / 2 - 46) / Math.abs(x || 1e-6), (H / 2 - (y < 0 ? 150 : 60)) / Math.abs(y || 1e-6)); g2.save(); g2.translate(W / 2 + x * k, H / 2 + y * k); g2.rotate(Math.atan2(y, x)); g2.beginPath(); g2.moveTo(24, 0); g2.lineTo(-14, -18); g2.lineTo(-6, 0); g2.lineTo(-14, 18); g2.closePath(); g2.lineWidth = 7; g2.strokeStyle = '#11323c'; g2.stroke(); g2.fillStyle = '#ff5b4d'; g2.fill(); g2.restore(); outlined(Math.round(arc(b.p, me.p)) + '', W / 2 + x * (k - 44), H / 2 + y * (k - 44), 17, '#fff'); } }
    floats = floats.filter(f => (f.age += dt) < 1.1); for (const f of floats) { const q = view.project(f.p, f.alt); if (q) { g2.globalAlpha = Math.min(1, (1.1 - f.age) * 3); outlined(f.t, q[0], q[1] - 30 - f.age * 46, f.size * big, f.color); g2.globalAlpha = 1; } }
  }
  if (stick && mode === 'play') {                          // a faint ring, and a knob that fills in as you push harder
    const r = stick.max, d = Math.min(1, Math.hypot(stick.x - stick.x0, stick.y - stick.y0) / r); g2.fillStyle = g2.strokeStyle = '#fff';
    g2.globalAlpha = 0.09; g2.beginPath(); g2.arc(stick.x0, stick.y0, r, 0, 7); g2.fill(); g2.globalAlpha = 0.45; g2.lineWidth = 2.5; g2.stroke();
    g2.globalAlpha = 0.35 + 0.4 * d; g2.beginPath(); g2.arc(stick.x, stick.y, Math.min(24, r * 0.38), 0, 7); g2.fill(); g2.globalAlpha = 1;
  }
}

// --- Loop ----------------------------------------------------------------------------------
let prev = performance.now();
function tick(now) {
  requestAnimationFrame(tick); const real = C.clamp((now - prev) / 1000, 0, 0.5), dt = Math.min(real, 0.05); prev = now; if (mode === 'paused' || mode === 'daily') return; advance(dt, real);
}
function advance(dt, real = dt) {
  clock += dt;
  const still = hold && mode === 'play';                   // frozen while you tweak: the picture stays live, the rules wait
  if (mode === 'play' && !still) steerPlayer(dt);
  if (test && trial.safe && match.player.alive && mode === 'play') match.player.power.armor = 1e6;
  if (still) view.zoom = 1; else if (intro > 0) { const up = intro > SWOOP; intro -= dt; if (up && intro <= SWOOP) greeted(); view.zoom = 1 + 2.2 * C.clamp(intro / SWOOP, 0, 1) ** 2; }
  // Showdown: the camera swings over to the boss and back while everyone holds still.
  if (match.phase === 'boss' && match.freeze > 0 && mode !== 'menu') { const t = 3 - match.freeze, e = x => { x = C.clamp(x, 0, 1); return x * x * (3 - 2 * x); }; view.pan = 0.9 * e((t - 0.15) / 0.7) * (1 - e((t - 1.75) / 0.8)); } else view.pan = 0;
  let sim = dt; if (still) sim = 0; else if (hitstop > 0) { hitstop -= dt; sim = 0; } else if (mode === 'over') sim = dt * 0.5;
  const n = Math.max(1, Math.ceil(sim / (1 / 60) - 0.01)); if (sim) for (let i = 0; i < n; i++) match.step(sim / n);
  react();
  if (mode === 'menu' && match.result) return menu();
  view.shown = mode; view.update(match, dt, clock);
  if (mode !== 'menu') hud(dt); overlay(dt);
  if (mode === 'over' && (over -= dt) <= 0) { mode = 'result'; results(); }
}

// --- Screens -------------------------------------------------------------------------------
const mixer = document.querySelector('.mixer');              // one set of sound controls, used by the pause card and the pop-out
function pause() { closeTweaks(); mode = 'paused'; stick = null; $('pauseMix').append(mixer); show('pause'); paintSound(); tune(0.8); }
function resume() { mode = 'play'; show('pause', false); prev = performance.now(); tune(1); }
// The sound button on the home screen opens a small card. Tapping anywhere outside it closes it again.
function soundPop(on = true) {
  taps = 0; $('soundBtn').setAttribute('aria-expanded', on); if (!on) { show('soundPop', false); return; }
  text('master', ''); $('master').before(mixer); paintSound(); show('soundPop'); const r = $('soundBtn').getBoundingClientRect(), c = $('soundPop').firstElementChild; c.style.top = r.bottom + 16 + 'px'; c.style.left = Math.max(12, r.left - 6) + 'px'; c.style.setProperty('--tip', r.left + r.width / 2 - Math.max(12, r.left - 6) - 11 + 'px');
}
// Tweaks are for the person making the game. In the sound pop-out, switching Music off and on three times in a row opens them on this device.
let taps = 0;
function secret() { if ($('soundPop').classList.contains('hide') || save.master || ++taps < 6) return; master(true); text('master', 'Welcome, game master. Tweaks are open.'); sfx.chest(); }
function master(on) {
  save.master = on; store(); document.body.classList.toggle('master', on); tuned(); Object.assign(trial, { skin: null, up: null, safe: false, reach: 0 }); match?.retune();
}
// Two channels, each with a slider and an on/off switch. Moving a slider switches its channel back on.
const CHANNELS = [['vol', 'mute', 'volume', 'muted'], ['mus', 'musMute', 'music', 'musicMuted']];
function paintSound() {
  for (const [a, b, vol, off] of CHANNELS) { $(a).value = save[vol]; $(a).style.setProperty('--at', save[vol] + '%'); $(b).setAttribute('aria-checked', !save[off]); $(b).textContent = save[off] ? 'Off' : 'On'; }
  setSound({ sfx: save.volume / 100, sfxOn: !save.muted, music: save.music / 100, musicOn: !save.musicMuted });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
const click = (id, f) => $(id).addEventListener('click', e => { unlock(); sfx.click(); f(e); });
click('play', levels); click('levelsX', () => show('levels', false)); click('pauseBtn', () => mode === 'play' && pause()); click('resume', resume); click('quit', () => travel(save.level, menu)); click('soundBtn', () => soundPop()); $('soundPop').addEventListener('click', e => { if (e.target === $('soundPop')) soundPop(false); });
click('again', () => { const a = test ? match.stage : save.level, t = test; travel(a, () => start(a, t)); }); click('resMenu', () => travel(save.level, menu)); click('resShop', shop); click('shopBtn', shop); click('shopX', () => { show('shop', false); paintMenu(); });
for (const [a, b, vol, off] of CHANNELS) { click(b, () => { save[off] = !save[off]; store(); paintSound(); if (b === 'musMute') secret(); else taps = 0; }); $(a).addEventListener('input', e => { taps = 0; save[vol] = +e.target.value; save[off] = false; store(); paintSound(); }); } $('vol').addEventListener('change', () => sfx.drop());

const reskin = s => { match.player.skin = s; const x = view.meshes.get(match.player); if (x) { view.scene.remove(x.group); x.dispose(); view.meshes.delete(match.player); } };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const price = n => { const i = el('i', 'coin'); return [i, num(n)]; };
const saving = (b, cost) => { if (save.coins >= cost) return; b.disabled = true; b.className = 'saving'; b.style.setProperty('--got', save.coins / cost * 100 + '%'); };   // fills up as you save for it
function shop() {
  show('shop'); text('shopBank', num(save.coins));
  const buy = (cost, f) => () => { unlock(); if (save.coins < cost) return; save.coins -= cost; f(); sfx.buy(); store(); shop(); paintMenu(); };
  $('ups').replaceChildren(...Object.entries(C.UPGRADES).map(([k, u]) => {
    const l = save.up[k], max = l >= u.costs.length, b = el('button', max ? '' : 'sun', ...(max ? ['Max'] : price(u.costs[l]))); b.disabled = max; if (!max) saving(b, u.costs[l]); b.onclick = buy(u.costs[l], () => save.up[k]++);
    return el('div', '', el('div', '', el('b', '', u.name), u.each + ' per upgrade', el('div', 'pips', ...u.costs.map((_, i) => el('i', i < l ? 'on' : '')))), b);
  }));
  const D = daily.D, tag = n => [el('i', 'scale'), num(n)], world = C.worldOf(reached());
  const spend = (cost, f) => () => { unlock(); if (D.scales < cost) return; D.scales -= cost; f(); sfx.buy(); store(); shop(); };
  const card = (pic, name, own, on, cost, scales, get, use, note) => {
    const b = el('button', own ? '' : 'sun', ...(on ? ['Equipped'] : own ? ['Equip'] : scales ? tag(scales) : price(cost))); b.disabled = on; if (!own) scales ? D.scales < scales && (b.disabled = true, b.className = 'saving', b.style.setProperty('--got', D.scales / scales * 100 + '%')) : saving(b, cost);
    b.onclick = own ? () => { use(); sfx.click(); store(); shop(); } : scales ? spend(scales, get) : buy(cost, get); return el('div', on ? 'on' : '', pic, name, ...(note ? [el('small', '', note)] : []), b);
  };
  const skinCard = s => card(view.portrait(s), s.name, save.owned.includes(s.id), save.skin === s.id, s.cost, s.scales, () => save.owned.push(s.id), () => { save.skin = s.id; if (mode === 'menu') reskin(s); });
  const all = C.SKINS.filter(s => !s.scales), seen = all.filter(s => s.arena <= world), hidden = all.length - seen.length; text('shopScales', num(D.scales));
  $('skins').replaceChildren(...seen.map(skinCard), ...(hidden ? [el('div', 'more', `${hidden} more ${hidden > 1 ? 'skins' : 'skin'} to discover in later worlds`)] : []));
  $('foodShop').replaceChildren(...C.FOODS.map(f => card(view.foodPortrait(f.id), f.name, save.foods.includes(f.id), save.food === f.id, f.cost, 0, () => save.foods.push(f.id), () => { save.food = f.id; view.setFood(f.id); })));
  $('scaleSkins').replaceChildren(...C.SKINS.filter(s => s.scales).map(skinCard));
  $('perks').replaceChildren(...Object.entries(C.PERKS).map(([k, p]) => {                     // owned perks can be switched off
    const own = k in save.perks, b = el('button', own ? '' : 'sun', ...(own ? [save.perks[k] ? 'On' : 'Off'] : tag(p.scales))); if (own) { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', save.perks[k]); b.setAttribute('aria-label', p.name); } else if (D.scales < p.scales) { b.disabled = true; b.className = 'saving'; b.style.setProperty('--got', D.scales / p.scales * 100 + '%'); }
    const flip = () => { save.perks[k] = !save.perks[k]; view.trail = save.perks.trail; }; b.onclick = own ? () => { flip(); sfx.click(); store(); shop(); } : spend(p.scales, flip); return el('div', '', el('div', '', el('b', '', p.name), p.about), b);
  }));
}

// --- Picking a level: all 45, world by world, whether they're open yet or not -------------------
const LOCK = '<svg class="i lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z"/></svg>';
function levels() {
  const top = reached(); let here = null; show('levels');
  $('worlds').replaceChildren(...C.ARENAS.map((name, i) => {
    const w = i + 1, first = C.firstOf(w), shut = first > top, pic = el('img'); pic.src = `worlds/${w}.jpg`; pic.alt = ''; pic.loading = 'lazy'; pic.width = 800; pic.height = 400;
    const row = el('div', 'world' + (shut ? ' shut' : ''), pic, el('div', '', el('b', '', name), el('div', 'trio', ...Array.from({ length: C.EACH }, (_, j) => {
      const n = first + j, open = n <= top, done = n <= save.beat, b = el('button', open ? n === top && !done ? 'next' : '' : 'locked', el('b', '', String(n)), el('small', '', 'Boss ' + C.bossSize(n))); b.disabled = !open; b.setAttribute('aria-label', `Level ${n}, boss size ${C.bossSize(n)}${done ? ', beaten' : open ? '' : ', locked'}`);
      if (done) b.append(el('em', '', '✓')); if (!open) b.insertAdjacentHTML('beforeend', LOCK); b.onclick = () => { unlock(); sfx.click(); travel(n, () => start(n)); }; if (n === save.level) here = b; return b; })))); return row;
  }));
  text('levelsP', save.beat >= C.LEVELS ? 'Every level beaten. Play any of them again.' : `Beat a level to open the next. ${save.beat} of ${C.LEVELS} beaten.`); here?.closest('.world').scrollIntoView({ block: 'center' });
}

// --- Tweaks: everything can be changed while you play ------------------------------------------
const x2 = v => v.toFixed(2) + '×', pct = v => Math.round(v * 100) + '%', sec = v => (+v.toFixed(1)) + ' s', whole = v => String(v);
const SLIDERS = {
  steer: [['Overall speed', 'speed', 0.6, 1.6, 0.02, x2], ['Turning', 'turn', 0.5, 1.8, 0.02, x2], ['Drag needed for a full turn', 'stick', 0.4, 2, 0.05, x2], ['Turn snappiness', 'ease', 2, 14, 0.5, whole], ['Turn build-up', 'build', 0.02, 0.6, 0.01, v => v.toFixed(2) + ' s'], ['Camera distance', 'zoom', 0.6, 1.8, 0.02, x2], ['Camera shake', 'shake', 0, 2, 0.1, x2]],
  body: [['Length per level', 'long', 0.15, 1.2, 0.05, whole], ['Thickness per level', 'thick', 0.04, 0.3, 0.01, whole]],
  power2: [['Of each kind at once', 'each', 0, 5, 1, whole], ['Wait before one comes back', 'wait', 1, 60, 1, sec], ['How long they last', 'power', 3, 30, 1, sec], ['Speed boost', 'boost', 1.05, 2.5, 0.05, x2], ['Magnet reach', 'magnet', 4, 30, 1, whole], ['Beacon size', 'beacon', 0.5, 2, 0.05, x2]],
  food: [['Food on the planet', 'food', 60, 850, 10, whole], ['Regrown per second', 'regrow', 0, 40, 1, whole], ['Food size', 'foodSize', 0.5, 2.2, 0.05, x2], ['Bitten pieces last', 'dropLife', 5, 90, 1, sec]],
  sliders: [['Rivals (next round)', 'rivals', 1, 40, 1, whole], ['Aggression, level 1', 'aggr1', 0, 1, 0.05, pct], ['Aggression, level 45', 'aggr15', 0, 1, 0.05, pct], ['Rival speed, level 1', 'speed1', 0.6, 1.3, 0.01, x2], ['Rival speed, level 45', 'speed15', 0.6, 1.3, 0.01, x2], ['Boss size', 'bossSize', 0.4, 2, 0.05, x2], ['Boss speed', 'bossSpeed', 0.5, 1.5, 0.02, x2], ['Boss charge damage', 'bossHit', 0, 0.6, 0.02, pct], ['Hunt length (next round)', 'hunt', 15, 240, 5, sec], ['Boss fight length', 'boss', 15, 180, 5, sec]],
};
const tweaking = () => !$('tweaks').classList.contains('hide'), playing = () => mode === 'play';
function slider(name, value, min, max, step, f, set, home) {
  const i = el('input'), o = el('output'), l = el('label', '', name, o, i), paint = v => { o.textContent = f(v); l.classList.toggle('off', Math.abs(v - home) > 1e-6); };
  Object.assign(i, { type: 'range', min, max, step }); i.value = value; paint(+i.value); i.oninput = () => { set(+i.value); paint(+i.value); }; i.addEventListener('pointerup', () => i.blur()); return l;   // hand the arrow keys back to the snake
}
function tweaks() {
  const chips = (id, list, now, pick) => $(id).replaceChildren(...list.map(([v, name]) => { const b = el('button', v === now ? 'on' : '', name); b.setAttribute('aria-pressed', v === now); b.onclick = () => { unlock(); sfx.click(); pick(v); tweaks(); }; return b; }));
  const live = playing(), up = trial.up || save.up; show('live', live); show('tweakTip', !live);
  chips('flow', [[true, 'Frozen'], [false, 'Playing']], hold, v => { hold = v; stick = null; });
  chips('reach', [[0, 'My own'], ...[1, 8, 20, 30, 45].map(n => [n, 'Level ' + n])], trial.reach, v => { trial.reach = v; });
  chips('loaner', [[null, 'Mine'], ...C.SKINS.filter(s => s.id !== save.skin).map(s => [s.id, s.name])], trial.skin?.id ?? null, v => { trial.skin = C.SKINS.find(s => s.id === v) || null; if (live) { makeTest(); reskin(trial.skin || skin()); } });
  chips('boost', [['mine', 'What I own'], ['none', 'None'], ['max', 'All maxed']], !trial.up ? 'mine' : Object.values(up).every(v => v === 5) ? 'max' : Object.values(up).every(v => !v) ? 'none' : '', v => setStats(v === 'mine' ? null : Object.fromEntries(Object.keys(C.UPGRADES).map(k => [k, v === 'max' ? 5 : 0]))));
  $('stats').replaceChildren(...Object.entries(C.UPGRADES).map(([k, u]) => slider(u.name, up[k], 0, u.costs.length, 1, v => v ? `Level ${v}: ${u.at(v)}` : 'Not bought', v => { setStats({ ...(trial.up || save.up), [k]: v }); chipsOff(); }, save.up[k])));
  chips('safe', [[false, 'Can be eaten'], [true, "Can't be eaten"]], trial.safe, v => { trial.safe = v; if (live) { makeTest(); if (!v) match.player.power.armor = 0; } });
  for (const id in SLIDERS) $(id).replaceChildren(...SLIDERS[id].map(([name, k, min, max, step, f]) => slider(name, T[k], min, max, step, f, v => { save.tweaks[k] = T[k] = v; store(); match.retune(); }, C.TWEAKS[k])));
}
const chipsOff = () => { for (const b of $('boost').children) { b.className = ''; b.setAttribute('aria-pressed', false); } };
function setStats(up) { trial.up = up; if (playing()) { makeTest(); match.setUpgrades(up || save.up); } }
function makeRoom() { const on = tweaking() && mode !== 'menu', r = on && $('tweaks').getBoundingClientRect(); on ? r.width < W * 0.9 ? view.shift(r.width / 2, 0) : view.shift(0, r.height / 2) : view.shift(0, 0); }
function openTweaks() { hold = playing(); stick = null; tweaks(); show('tweakText', false); show('tweaks'); document.body.classList.add('tweaking'); $('tweaks').scrollTop = 0; makeRoom(); }
function closeTweaks() { show('tweaks', false); document.body.classList.remove('tweaking'); hold = false; makeRoom(); }
$('grid').replaceChildren(...Array.from({ length: C.LEVELS }, (_, i) => { const n = i + 1, b = el('button', '', String(n)); b.title = worldName(n); b.onclick = () => { unlock(); travel(n, () => start(n, true)); }; return b; }));
const DROPS = { speed: 'Speed', armor: 'Armor', magnet: 'Magnet' };
$('drops').replaceChildren(...Object.entries(DROPS).map(([k, n]) => { const b = el('button', '', n); b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" style="fill:${POWER_COLOR[k]}"><path d="${POWER_ICON[k]}"/></svg>`); b.onclick = () => { if (!playing()) return; unlock(); sfx.click(); makeTest(); match.dropPower(k); }; return b; }));
const cheat = (id, f) => click(id, () => { if (!playing() || !match.player.alive) return; makeTest(); f(match.player); });
cheat('dropAll', () => Object.keys(DROPS).forEach((k, i) => match.dropPower(k, (i - 1) * 0.75)));
for (const [id, n] of [['less', -10], ['more', 10], ['lots', 50]]) cheat(id, s => { s.level = C.clamp(s.level + n, 1, 600); s.peak = Math.max(s.peak, s.level); s.resize(); match.rank(); });
cheat('toBoss', () => { match.skipToBoss(); closeTweaks(); });
click('tweakBtn', openTweaks); click('hudTweak', () => playing() && (tweaking() ? closeTweaks() : openTweaks())); click('tweakX', closeTweaks); click('pauseTweak', () => { resume(); openTweaks(); });
click('tweakHide', () => { const playing2 = playing(); if (trial.skin) reskin(skin()); if (trial.safe) match.player.power.armor = 0; master(false); closeTweaks(); if (playing2) match.setUpgrades(save.up); paintMenu(); });
click('tweakReset', () => { save.tweaks = { ...C.TWEAKS }; Object.assign(T, save.tweaks); trial.safe = false; trial.reach = 0; match.player.power.armor = Math.min(match.player.power.armor, T.power); if (trial.skin) { trial.skin = null; reskin(skin()); } store(); match.retune(); setStats(null); tweaks(); });

// Tweaks live only on the device they were made on, so this turns them into a message you can send.
const LABEL = Object.fromEntries(Object.values(SLIDERS).flat().map(([name, k, , , , f]) => [k, [name.replace(' (next round)', ''), f]]));
function report() {
  const base = C.TWEAKS, out = Object.keys(base).filter(k => save.tweaks[k] !== undefined && Math.abs(save.tweaks[k] - base[k]) > 1e-6).map(k => `${LABEL[k][0]}: ${LABEL[k][1](save.tweaks[k])} (normal ${LABEL[k][1](base[k])})`);
  return 'My Vipera tweaks\n' + (out.length ? out.join('\n') : 'Everything is at its normal setting.');
}
click('tweakSend', async () => {
  const t = report(), b = $('tweakSend'), box = $('tweakText'); box.value = t; box.rows = Math.min(12, t.split('\n').length + 1); show('tweakText');
  if (navigator.share && navigator.maxTouchPoints) { try { await navigator.share({ text: t }); } catch { } return; }
  let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { box.focus(); box.select(); try { ok = document.execCommand('copy'); } catch { } } b.textContent = ok ? 'Copied' : 'Select the text below to copy it'; setTimeout(() => { b.textContent = 'Send my tweaks'; }, 2200);
});

// --- Dailies -------------------------------------------------------------------------------------
let cut = false;                                           // a friend's link can arrive in the middle of a round, which ends it
const toDaily = () => { if (mode !== 'menu' && mode !== 'daily') cut = true; mode = 'daily'; stick = null; hold = false; closeTweaks(); for (const s of ['menu', 'hud', 'result', 'pause', 'shop', 'levels', 'soundPop']) show(s, false); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, lab.width, lab.height); };
const toMenu = used => { prev = performance.now(); if (used || cut) { cut = false; travel(save.level, menu); } else { mode = 'menu'; show('menu'); paintMenu(); } };
const daily = dailies({ level: reached, shop, save, store, el, sfx, unlock, view, skin, music: (back, tune = 'world') => music(tune, back), coins: paintMenu, portrait: id => view.portrait(C.SKINS.find(s => s.id === id)),
  enter: toDaily, leave: toMenu,
  curtain: (name, f) => { text('load', name + '…'); show('load'); setTimeout(() => { f(); show('load', false); }, 60); },
  home: () => { for (const p of ['shop', 'levels', 'soundPop']) show(p, false); if (mode !== 'menu' && mode !== 'daily') { toDaily(); toMenu(); } } });
click('dailyBtn', () => daily.hub());

document.body.classList.toggle('master', !!save.master); for (const e of document.querySelectorAll('.ver')) e.textContent = `Version ${VERSION}, ${new Date(BUILD.slice(0, 10) + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`;
resize(); paintSound(); view.foodLook = C.FOODS.some(f => f.id === save.food) ? save.food : 'bugs'; view.trail = save.perks.trail; menu(); view.update(match, 0.001, 0);        // build every shader while the loading text is still up
show('load', false); prev = performance.now(); requestAnimationFrame(tick); setTimeout(prepare, 400); daily.arrive();
window.vipera = { daily, get match() { return match; }, get mode() { return mode; }, view, start, resume, save, advance, C, sound, trial, get test() { return test; }, get hold() { return hold; } };   // for testing from the console
