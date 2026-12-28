// Small synthesised arcade sounds, and the two tunes from music.js. No audio files.
import { render } from './music.js';
let ctx, out, songs, combo = 0, last = 0, want = null, duck = 1, playing = null, hold = 0;
let air = null; const mix = { sfx: 0.7, sfxOn: true, music: 0.6, musicOn: true }, loops = {}, glide = (g, v, t = 0.12) => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(v, ctx.currentTime, t); };
// Browsers only allow sound after a tap or key press, so everything starts here.
// iPhones have three traps: the silent switch mutes this kind of sound unless the page says it is playing media; a call or
// a trip to the home screen can leave the sound stopped; and sometimes it says it's running when it isn't. Each tap checks all three.
const session = () => { try { if (navigator.audioSession) navigator.audioSession.type = mix.sfxOn || mix.musicOn && mix.music > 0 ? 'playback' : 'auto'; } catch { } };
let hum = null, seenAt = -1, seenWhen = 0;
function oldPhone() {                                       // iPhones too old for audioSession: a silent looping clip has the same effect
  if (hum || navigator.audioSession || !/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''))) return;
  const n = 800, b = new Uint8Array(44 + n), d = new DataView(b.buffer), put = (at, s) => { for (let i = 0; i < s.length; i++) b[at + i] = s.charCodeAt(i); }; put(0, 'RIFF'); d.setUint32(4, 36 + n, true); put(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); put(36, 'data'); d.setUint32(40, n, true); b.fill(128, 44);
  hum = new Audio('data:audio/wav;base64,' + btoa(String.fromCharCode(...b))); hum.loop = true; hum.setAttribute('playsinline', '');
}
const stuck = () => { const n = performance.now(), dead = ctx.state === 'running' && seenWhen && n - seenWhen > 700 && ctx.currentTime === seenAt; if (!seenWhen || n - seenWhen > 700) { seenAt = ctx.currentTime; seenWhen = n; } return dead; };
export function unlock() {
  try {
    session(); oldPhone(); if (hum?.paused) hum.play().catch(() => {});
    if (ctx && (ctx.state === 'closed' || stuck())) { ctx.close?.().catch?.(() => {}); ctx = playing = air = null; seenWhen = 0; }
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); const c = ctx.createDynamicsCompressor(); c.connect(ctx.destination); out = ctx.createGain(); out.connect(c); songs = ctx.createGain(); songs.gain.value = 0; songs.connect(c); level(); follow(); }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
const level = () => { if (!ctx) return; out.gain.value = mix.sfxOn ? mix.sfx * 0.6 : 0; glide(songs, mix.musicOn ? mix.music ** 1.4 * 0.75 * duck : 0); };
export function setSound(m) { Object.assign(mix, m); session(); level(); follow(); if (ctx && !loops.boss) prepare(); }
// Which tune should be playing (or null for silence), and how far it steps back behind menus.
export function music(name, back = 1, after = 0) { if (name === want && back === duck) return; if (name !== want) hold = after; want = name; duck = back; level(); follow(); }
let busy = false;
export async function prepare() { if (busy || !mix.musicOn) return; busy = true; for (const k of ['world', 'boss']) if (!loops[k]) try { loops[k] = await render(k); follow(); } catch { } busy = false; }
function follow() {
  if (!ctx) return; const next = mix.musicOn && mix.music > 0 ? want : null; if (playing && playing.name === next) return;
  if (playing) { const { src, g } = playing; glide(g, 0, 0.16); src.stop(ctx.currentTime + 0.9); playing = null; }
  if (!next || !loops[next]) return;
  const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + hold; hold = 0; src.buffer = loops[next]; src.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.05); src.connect(g).connect(songs); src.start(t); playing = { name: next, src, g };
}
document.addEventListener('visibilitychange', () => { seenWhen = 0; if (document.hidden) hum?.pause(); if (ctx) document.hidden ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {}); });
export const sound = { get state() { return { ctx: ctx?.state, playing: playing?.name || null, want, duck, ready: Object.keys(loops), music: songs?.gain.value, sfx: out?.gain.value }; }, loops };   // for testing
function tone(f, f2, dur, type = 'square', g = 0.2, at = 0) {
  if (!ctx || !mix.sfxOn) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), a = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, f, g = 0.3) { if (!ctx || !mix.sfxOn) return; const n = ctx.sampleRate * dur | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = b; q.type = 'lowpass'; q.frequency.value = f; a.gain.value = g; s.connect(q).connect(a).connect(out); s.start(); }
// Rushing air for the Run (0 off, 1 flat out), and the music picking up a touch with it.
export function rush(k) {
  if (!ctx) return; if (!air && k > 0) { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * 0.86 + (Math.random() * 2 - 1) * 0.14; d[i] = v * 2.4 * Math.min(1, i / 4000, (n - i) / 4000); } const src = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = b; src.loop = true; q.type = 'bandpass'; q.Q.value = 0.8; g.gain.value = 0; src.connect(q).connect(g).connect(out); src.start(); air = { src, q, g }; }
  if (air) { glide(air.g, k * k * 0.5); air.q.frequency.setTargetAtTime(350 + 1500 * k, ctx.currentTime, 0.1); if (k <= 0) { air.src.stop(ctx.currentTime + 0.5); air = null; } } if (playing) playing.src.playbackRate.setTargetAtTime(1 + 0.07 * k, ctx.currentTime, 0.3);
}
const step = () => { const n = performance.now(); combo = n - last < 700 ? Math.min(combo + 1, 14) : 0; last = n; return 2 ** ([0, 2, 4, 7, 9][combo % 5] / 12 + Math.floor(combo / 5)); };
export const sfx = {
  food: () => { const k = step(); tone(440 * k, 620 * k, 0.07, 'triangle', 0.26); },
  drop: () => { const k = Math.min(step(), 3); tone(329.6 * k, 587.3 * k, 0.09, 'sine', 0.34); tone(740 * k, 988 * k, 0.07, 'triangle', 0.13, 0.03); },   // a juicy gulp
  bite: () => { noise(0.12, 1800, 0.5); tone(300, 90, 0.14, 'sawtooth', 0.22); },
  kill: () => { noise(0.2, 1200, 0.6); tone(220, 60, 0.22, 'sawtooth', 0.26); tone(520, 1040, 0.16, 'triangle', 0.24, 0.08); },
  hurt: () => { tone(420, 110, 0.28, 'sawtooth', 0.28); noise(0.15, 900, 0.4); },
  bounce: () => { tone(170, 330, 0.13, 'sine', 0.5); },
  land: () => noise(0.12, 420, 0.5), smash: () => { noise(0.26, 1500, 0.7); tone(150, 48, 0.24, 'square', 0.2); setTimeout(() => noise(0.12, 2600, 0.25), 70); },
  chest: () => { tone(180, 260, 0.12, 'square', 0.12); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, f, 0.24, 'triangle', 0.24, 0.16 + i * 0.07)); },
  speed: () => tone(300, 1200, 0.3, 'sawtooth', 0.14), armor: () => { tone(500, 500, 0.12, 'triangle', 0.3); tone(750, 750, 0.25, 'triangle', 0.3, 0.09); }, magnet: () => { tone(200, 500, 0.18, 'square', 0.12); tone(500, 200, 0.18, 'square', 0.12, 0.16); },
  powerEnd: () => tone(500, 240, 0.2, 'triangle', 0.16), tick: () => tone(880, 880, 0.06, 'square', 0.1),
  boss: () => { [0, 0.28, 0.56].forEach((t, i) => tone(110 * (i === 2 ? 1.5 : 1), 70, 0.4, 'sawtooth', 0.32, t)); noise(0.7, 300, 0.7); },
  windup: () => tone(140, 420, 0.5, 'sawtooth', 0.16), charge: () => { noise(0.4, 900, 0.5); tone(260, 80, 0.4, 'sawtooth', 0.2); },
  victory: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.3, i * 0.12)), defeat: () => [392, 349, 311, 233].forEach((f, i) => tone(f, f * 0.97, 0.3, 'triangle', 0.28, i * 0.17)),
  // The dailies
  crack: () => { noise(0.05, 5200, 0.5); setTimeout(() => noise(0.09, 3600, 0.6), 130); tone(520, 1180, 0.16, 'triangle', 0.24, 0.27); tone(780, 1570, 0.14, 'triangle', 0.16, 0.36); },
  step: k => tone(300 + 420 * k, 340 + 460 * k, 0.045, 'triangle', 0.12), nope: () => tone(190, 130, 0.12, 'sine', 0.3), open: () => [659, 880, 1175].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.22, 0.12 + i * 0.09)),
  dive: () => { tone(620, 90, 0.6, 'sine', 0.36); noise(0.4, 500, 0.4); }, count: go => tone(go ? 880 : 440, go ? 880 : 440, go ? 0.34 : 0.13, 'triangle', 0.34),
  shave: () => { noise(0.14, 6500, 0.24); tone(900, 1500, 0.09, 'sine', 0.15); }, pad: () => { tone(300, 1500, 0.28, 'sawtooth', 0.13); tone(600, 1800, 0.22, 'triangle', 0.16, 0.05); },
  max: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.27, i * 0.055)); tone(200, 1600, 0.4, 'sawtooth', 0.09); }, hold: n => { const f = 1047 * 2 ** (Math.min(n, 12) / 12); tone(f, f, 0.09, 'triangle', 0.2); tone(f * 1.5, f * 1.5, 0.1, 'triangle', 0.14, 0.06); },
  buy: () => { tone(660, 660, 0.08, 'square', 0.12); tone(990, 990, 0.18, 'square', 0.12, 0.08); }, click: () => tone(600, 760, 0.05, 'triangle', 0.2),
};
