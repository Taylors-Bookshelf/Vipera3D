// The tunes, written out as notes and rendered once into seamless loops, so playing them costs almost nothing.
// Both sit in the key the food sounds use (A major, and its relative F sharp minor for the boss), so eating always fits.
const RATE = 32000, STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const midi = n => 12 * (+n.at(-1) + 1) + STEP[n[0]] + (n[1] === '#' ? 1 : 0), hz = m => 440 * 2 ** ((m - 69) / 12);
const CHORD = { A: ['a', 'c#', 'e'], D: ['d', 'f#', 'a'], E: ['e', 'g#', 'b'], Bm: ['b', 'd', 'f#'], 'C#m': ['c#', 'e', 'g#'], 'F#m': ['f#', 'a', 'c#'] };

// Notes are name.length in sixteenths, one string per bar; r is a rest.
export const PARTS = {
  // --- World tune: sunny and bouncy, 120 bpm
  A: { chords: ['D', 'E', 'C#m', 'F#m', 'D', 'E', 'A', 'A'], lead: ['f#5.3 a5.3 f#5.2 e5.4 r.4', 'e5.3 g#5.3 e5.2 b4.4 r.4', 'c#5.3 e5.3 g#5.2 f#5.2 e5.2 c#5.4', 'a4.3 c#5.3 e5.2 c#5.6 r.2', 'f#5.3 a5.3 f#5.2 e5.2 f#5.2 a5.4', 'b5.3 a5.3 g#5.2 e5.6 r.2', 'c#5.2 e5.2 a5.4 g#5.2 e5.2 c#5.4', 'b4.2 c#5.2 a4.6 r.6'] },
  A2: { chords: ['D', 'E', 'C#m', 'F#m', 'D', 'E', 'A', 'A'], lead: ['f#5.3 a5.3 f#5.2 e5.4 f#5.2 a5.2', 'b5.3 g#5.3 e5.2 g#5.4 r.4', 'g#5.3 e5.3 c#5.2 e5.2 f#5.2 g#5.4', 'a5.3 f#5.3 e5.2 c#5.6 r.2', 'f#5.3 a5.3 b5.2 a5.2 f#5.2 e5.4', 'g#5.3 a5.3 b5.2 e5.6 r.2', 'c#6.4 a5.2 e5.2 f#5.2 e5.2 c#5.4', 'e5.2 c#5.2 a4.6 r.6'] },
  B: { chords: ['Bm', 'E', 'C#m', 'F#m', 'Bm', 'D', 'E', 'E'], lead: ['d5.6 f#5.6 b5.4', 'g#5.8 e5.4 f#5.4', 'e5.6 g#5.6 c#6.4', 'a5.8 f#5.4 e5.4', 'd5.4 f#5.4 b5.4 a5.4', 'a5.6 f#5.6 d5.4', 'e5.3 g#5.3 b5.2 a5.2 g#5.2 b5.4', 'e5.8 r.8'] },
  C: { calm: 1, chords: ['D', 'A', 'E', 'F#m', 'D', 'A', 'Bm', 'E'], lead: ['a5.2 r.2 f#5.2 r.2 d5.4 r.4', 'c#5.2 r.2 e5.2 r.2 a5.4 r.4', 'b5.2 r.2 g#5.2 r.2 e5.4 r.4', 'c#5.2 r.2 f#5.2 r.2 a5.4 r.4', 'f#5.2 r.2 a5.2 r.2 d6.4 c#6.4', 'a5.6 e5.6 r.4', 'b4.2 d5.2 f#5.2 b5.2 a5.4 f#5.4', 'g#5.4 f#5.4 e5.4 r.4'] },
  // --- Boss tune: a strutting minor riff, 132 bpm
  X: { chords: ['F#m', 'F#m', 'D', 'E', 'F#m', 'F#m', 'D', 'E'], lead: ['f#5.3 f#5.1 a5.2 c#6.4 b5.2 a5.2 g#5.2', 'f#5.6 c#5.2 e5.2 f#5.6', 'a5.3 a5.1 b5.2 a5.4 f#5.2 d5.4', 'g#5.4 b5.4 e5.6 r.2', 'f#5.3 f#5.1 a5.2 c#6.4 e6.2 c#6.4', 'b5.3 a5.3 f#5.6 r.4', 'd6.4 c#6.2 b5.4 a5.2 f#5.4', 'g#5.3 a5.3 b5.2 g#5.4 e5.4'] },
  Y: { chords: ['D', 'E', 'A', 'F#m', 'D', 'E', 'F#m', 'F#m'], lead: ['f#5.4 a5.4 d6.6 c#6.2', 'b5.6 g#5.6 e5.4', 'a5.4 c#6.4 e6.6 c#6.2', 'c#6.6 a5.6 f#5.4', 'd6.3 c#6.3 a5.2 f#5.4 a5.4', 'b5.3 a5.3 g#5.2 b5.4 e6.4', 'c#6.6 a5.4 b5.2 c#6.4', 'f#5.8 r.8'] },
  Z: { riff: 1, chords: ['F#m', 'F#m', 'E', 'E', 'D', 'D', 'E', 'E'], lead: ['f#4.2 r.2 a4.2 r.2 c#5.4 r.4', 'a4.2 r.2 c#5.2 r.2 f#5.4 r.4', 'e4.2 r.2 g#4.2 r.2 b4.4 r.4', 'g#4.2 r.2 b4.2 r.2 e5.4 r.4', 'd5.2 r.2 f#5.2 r.2 a5.4 r.4', 'a5.2 f#5.2 d5.2 f#5.2 a5.4 r.4', 'b5.2 g#5.2 e5.2 g#5.2 b5.4 r.4', 'g#5.2 a5.2 b5.4 c#6.4 r.4'] },
};
export const SONGS = { world: { bpm: 120, form: ['A', 'A2', 'B', 'C', 'A2'] }, boss: { bpm: 132, boss: 1, form: ['X', 'Y', 'X', 'Z'] },
  run: { bpm: 144, drive: 1, form: ['A2', 'B', 'A', 'B'] } };           // the world tune made into a race: quicker, a beat on every count, and a running bass

// Turn a song into plain events: [instrument, start in sixteenths, length, pitch, loudness, pan]
export function score(name) {
  const song = SONGS[name], out = []; let bar = 0; const add = (...e) => out.push(e);
  song.form.forEach((id, turn) => {
    const P = PARTS[id], last = P.chords.length - 1;
    P.chords.forEach((ch, b) => {
      const t0 = bar++ * 16, tones = CHORD[ch], near = (i, low) => { let m = midi(tones[((i % 3) + 3) % 3] + '4'); while (m < low) m += 12; while (m >= low + 12) m -= 12; return m; }, root = near(0, 38), fill = b === last;
      // Lead, with a softer second voice a chord tone below on the busier repeats
      let at = 0; for (const w of P.lead[b].split(' ')) { const [n, l] = w.split('.'), len = +l; if (n !== 'r') { const m = midi(n); add(P.calm ? 'bell' : 'lead', t0 + at, len, m, at % 8 ? 0.85 : 1, 0); if (id === 'A2' || id === 'Y' || id === 'B') { let h = 0; for (let i = 0; i < 3; i++) for (const o of [48, 60, 72]) { const c = midi(tones[i] + '0') - 12 + o; if (c <= m - 3 && c > h) h = c; } add('soft', t0 + at, len, h, 0.7, 0.3); } } at += len; }
      // Bass
      const line = song.drive ? [0, 2, 4, 6, 8, 10, 12, 14].map(s => [s, s % 4 ? 12 : 0, 1]) : song.boss ? [[0, 0, 2], [3, 0, 1], [4, 12, 2], [6, 0, 2], [8, 0, 1], [10, 7, 2], [12, 12, 2], [14, 10, 2]] : P.calm ? [[0, 0, 6], [8, 7, 4], [12, 0, 4]] : [[0, 0, 2], [3, 12, 1], [6, 0, 2], [8, 7, 2], [11, 12, 1], [14, 0, 2]];
      for (const [s, up, l] of line) { let n = root + up; if (up === 10) n = root + (ch === 'F#m' ? 10 : 7); add('bass', t0 + s, l, n, s ? 0.85 : 1, 0); }
      // Chords: a soft bed, short off-beat stabs, and a rolling arpeggio
      for (let i = 0; i < 3; i++) add('pad', t0, 16, near(i, 57), 1, (i - 1) * 0.5);
      if (!P.calm) for (const s of song.boss ? [2, 6, 11, 14] : [2, 6, 10, 14]) for (let i = 0; i < 3; i++) add('stab', t0 + s, 1, near(i, 61), 0.9, (i - 1) * 0.6);
      const roll = song.boss ? [0, 2, 1, 2] : [0, 1, 2, 1]; for (let s = 0; s < 16; s += P.calm || id === 'B' || song.boss ? 1 : 2) add('arp', t0 + s, 1, near(roll[(s >> (P.calm || id === 'B' || song.boss ? 0 : 1)) % 4], 69) + (s % 16 > 11 ? 12 : 0), s % 4 ? 0.6 : 0.9, s % 8 < 4 ? -0.45 : 0.45);
      // Drums
      for (const s of song.drive ? [0, 4, 8, 12] : P.calm ? [0, 8] : song.boss ? [0, 6, 8, 11] : [0, 7, 8]) add('kick', t0 + s, 1, 0, s === 7 || s === 11 || s === 6 ? 0.6 : 1, 0);
      if (!P.calm || b > 3) for (const s of [4, 12]) add('clap', t0 + s, 1, 0, P.calm ? 0.5 : 1, 0.08);
      for (let s = 0; s < 16; s += 2) add('hat', t0 + s, 1, 0, s % 4 === 2 ? 1 : 0.45, -0.25); if (song.boss || id === 'A2') for (let s = 1; s < 16; s += 2) add('hat', t0 + s, 1, 0, 0.25, 0.25);
      if (fill) for (const [s, n] of [[10, 57], [12, 54], [13, 50], [14, 45]]) add('tom', t0 + s, 1, n, 0.8, (52 - n) / 20);
      if (b === 0) add('crash', t0, 16, 0, turn ? 0.7 : 0.45, 0.2);
    });
  });
  return { events: out, steps: bar * 16, spb: 60 / song.bpm / 4 };
}

// Two bars at a time, each left to ring out and laid over the next. A whole song in one go would take the browser ten times as long.
export async function render(name) {
  const { events, steps, spb } = score(name), loop = Math.round(steps * spb * RATE), mix = [new Float32Array(loop), new Float32Array(loop)], CHUNK = 32;
  for (let from = 0; from < steps; from += CHUNK) {
    const part = await piece(events.filter(e => e[1] >= from && e[1] < from + CHUNK).map(e => [e[0], e[1] - from, ...e.slice(2)]), CHUNK * spb + 1.6, spb), at = Math.round(from * spb * RATE);
    for (const c of [0, 1]) { const a = part.getChannelData(c), m = mix[c]; for (let i = 0; i < a.length; i++) m[(at + i) % loop] += a[i]; }      // the last notes ring on into the start
    await new Promise(f => setTimeout(f));
  }
  const made = new AudioBuffer({ numberOfChannels: 2, length: loop, sampleRate: RATE });
  for (const c of [0, 1]) { const m = mix[c]; for (let i = 0; i < loop; i++) m[i] = Math.tanh(m[i] * 1.05) * 0.8; made.copyToChannel(m, c); }          // rounds off the peaks
  return made;
}
function piece(events, seconds, spb) {
  const ac = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const glue = ac.destination;
  const echo = ac.createDelay(1), back = ac.createGain(), dull = ac.createBiquadFilter(); echo.delayTime.value = spb * 3; back.gain.value = 0.32; dull.type = 'lowpass'; dull.frequency.value = 2400; echo.connect(dull); dull.connect(back); back.connect(echo); dull.connect(gain(0.5, glue));
  const pulse = duty => { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) im[i] = 2 / (i * Math.PI) * Math.sin(Math.PI * i * duty) * (1 - i / n) ** 0.7; return ac.createPeriodicWave(re, im); };
  const hiss = ac.createBuffer(1, RATE, RATE), hd = hiss.getChannelData(0); let seed = 7; for (let i = 0; i < RATE; i++) { seed = seed * 16807 % 2147483647; hd[i] = seed / 1073741823.5 - 1; }
  // wave, filter, loudness, attack, hold (share of the note), fade out, echo
  const V = { lead: [pulse(0.25), 3900, 0.185, 0.008, 0.85, 0.09, 0.3], soft: [pulse(0.5), 2000, 0.075, 0.012, 0.85, 0.1, 0.12], bell: ['triangle', 5200, 0.2, 0.004, 0.2, 0.5, 0.5], bass: [pulse(0.5), 700, 0.29, 0.006, 0.8, 0.07, 0], pad: ['sawtooth', 760, 0.032, 0.12, 0.95, 0.2, 0], stab: [pulse(0.35), 2100, 0.05, 0.004, 0.5, 0.08, 0.1], arp: ['triangle', 4800, 0.07, 0.003, 0.3, 0.1, 0.25] };
  const lane = {}; for (const k in V) { const q = lane[k] = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = V[k][1]; q.Q.value = 0.6; q.connect(glue); if (V[k][6]) q.connect(gain(V[k][6], echo)); }
  const pan = (v, to) => { if (!v) return to; if (!to._p) to._p = new Map(); const id = v.toFixed(2); if (!to._p.has(id)) { const p = ac.createStereoPanner(); p.pan.value = v; p.connect(to); to._p.set(id, p); } return to._p.get(id); };
  const noise = (t, len, type, f, g, to) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = hiss; q.type = type; q.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(q); q.connect(a); a.connect(to); s.start(t, (t * 7.3) % 0.4, len + 0.02); };
  const thump = (t, f0, f1, len, g, to) => { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0004, t + len); o.connect(a); a.connect(to); o.start(t); o.stop(t + len + 0.02); };
  for (const [k, s, l, n, loud, side] of events) {
    const t = s * spb, len = l * spb;
    if (k === 'kick') thump(t, 150, 48, 0.24, 0.52 * loud, glue); else if (k === 'tom') thump(t, hz(n) * 1.5, hz(n), 0.22, 0.3 * loud, pan(side, glue));
    else if (k === 'clap') { noise(t, 0.16, 'bandpass', 1700, 0.42 * loud, pan(side, glue)); noise(t + 0.012, 0.1, 'highpass', 2600, 0.13 * loud, glue); thump(t, 230, 170, 0.09, 0.16 * loud, glue); }
    else if (k === 'hat') noise(t, loud > 0.9 ? 0.075 : 0.035, 'highpass', 7000, 0.19 * loud, pan(side, glue)); else if (k === 'crash') noise(t, 1.3, 'highpass', 5200, 0.12 * loud, pan(side, glue));
    else {
      const [wave, , g, atk, hold, rel] = V[k], o = ac.createOscillator(), a = ac.createGain(), stop = t + len * hold + rel; if (typeof wave === 'string') o.type = wave; else o.setPeriodicWave(wave); o.frequency.value = hz(n); o.detune.value = k === 'pad' ? side * 14 : 0;
      a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g * loud, t + atk); a.gain.setTargetAtTime(g * loud * (k === 'bell' || k === 'arp' || k === 'stab' ? 0.2 : 0.72), t + atk, 0.09); a.gain.setTargetAtTime(0, t + len * hold, rel / 3.2);
      if (k === 'lead' && l >= 4) { const v = ac.createOscillator(), d = ac.createGain(); v.frequency.value = 5.5; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(hz(n) * 0.007, t + len); v.connect(d); d.connect(o.frequency); v.start(t); v.stop(stop); }
      o.connect(a); a.connect(pan(side, lane[k])); o.start(t); o.stop(stop);
    }
  }
  return ac.startRendering();
}
