// Tail tips: the last bit of every snake, and the only part a smaller snake can bite. Each species has its own.
// f runs from where the body ends (0) to the very tip (1). side and high are half-widths in tip units; look colours it.
import { clamp } from './config.js';
const bell = (x, m, w) => Math.exp(-(((x - m) / w) ** 2)), round = (f, from = 0.86) => f < from ? 1 : Math.sqrt(Math.max(0, 1 - ((f - from) / (1 - from)) ** 2));
const ease = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// wag: how it moves (speed, size). tip: base, accent and dark colours. lit: how much it glows by itself.
export const TAILS = {
  rattle: { id: 0, wag: [38, 0.1], tip: ['#ffdc85', '#8c4d1a', '#5a2c0c'], side: f => (0.62 + 0.48 * Math.abs(Math.sin(f * 4 * 3.1416)) ** 0.6) * (1.08 - f * 0.3) * round(f, 0.93) },
  lure:   { id: 1, wag: [7, 0.34], tip: ['#fff3a6', '#ff9f7a', '#c65a3a'], side: f => (0.82 - 0.3 * f + 0.07 * Math.cos(f * 44)) * round(f) },                                      // a wriggling grub
  whip:   { id: 2, wag: [6, 0.3], tip: ['#fff6e0', '#2b1a20', '#2b1a20'], side: f => (0.98 - 0.66 * f) * round(f, 0.92) },                                                         // ringed and slender
  decoy:  { id: 3, wag: [5, 0.26], tip: ['#ffe04a', '#26202e', '#ffffff'], side: f => (0.72 + 0.62 * bell(f, 0.62, 0.26)) * round(f, 0.8) },                                       // a false head with eyespots
  ball:   { id: 4, wag: [5, 0.24], tip: ['#ffd36a', '#4a2a18', '#2e1a12'], side: f => Math.max(0.58 * (1 - ease(f, 0.8, 0.95)), 1.42 * Math.sqrt(Math.max(0, 1 - ((f - 0.67) / 0.33) ** 2))) },
  spade:  { id: 5, wag: [5, 0.24], tip: ['#f8e9a0', '#4b4a1c', '#24260c'], side: f => Math.max(0.55 * (1 - f), f < 0.3 ? 0 : 2.05 * ease(f, 0.28, 0.46) * (1 - ((f - 0.46) / 0.54 > 0 ? ((f - 0.46) / 0.54) ** 1.25 : 0))), high: f => 0.5 - 0.3 * f },
  leaf:   { id: 6, wag: [4, 0.24], tip: ['#f0b46a', '#a3532e', '#4a2030'], side: f => Math.max(0.5 * (1 - f), 1.75 * Math.sin(Math.PI * clamp((f - 0.16) / 0.84, 0, 1) ** 0.8) ** 0.9 * (1 + 0.1 * Math.cos(f * 50))), high: f => 0.46 - 0.3 * f },
  lamp:   { id: 7, wag: [5, 0.26], lit: 0.45, tip: ['#ffb3dc', '#ff2f98', '#0b0f2b'], side: f => Math.max(f < 0.46 ? 0.62 + 0.2 * Math.cos(f * 41) : 0, 1.3 * Math.sqrt(Math.max(0, 1 - ((f - 0.7) / 0.3) ** 2))) },
  flame:  { id: 8, wag: [9, 0.3], lit: 0.4, tip: ['#fff6a0', '#ff9d1f', '#e02a12'], side: (f, t) => (0.62 + 1.0 * bell(f, 0.3, 0.2)) * (1 - f ** 1.7) * (1 + 0.16 * f * Math.sin(f * 11 - t * 13)), high: f => 0.75 * (1 - f ** 2) },
  fan:    { id: 9, wag: [4, 0.3], lit: 0.35, tip: ['#8ef0ff', '#ff86ec', '#2c2790'], side: (f, t) => (0.5 + 2.0 * ease(f, 0.1, 0.92) + 0.07 * Math.sin(f * 14 - t * 5)) * round(f, 0.88), high: f => 0.48 - 0.32 * f },
  gem:    { id: 10, wag: [4, 0.2], lit: 0.12, tip: ['#ffffff', '#a86bff', '#46b8ff'], side: f => Math.max(0.5 * (1 - f), f < 0.18 ? 0 : f < 0.5 ? (f - 0.18) / 0.32 * 1.6 : (1 - f) / 0.5 * 1.6) },
};
// Colours by kind. f along the tip, a round from the top, x across (-1 to 1); t0 base, t1 accent, t2 dark.
export const TAIL_GLSL = `
  vec3 tipSkin(int k, float f, float a, float x, vec3 t0, vec3 t1, vec3 t2, float time){
    float ax = abs(x), top = step(abs(a), 1.6);
    if (k == 0) { float b = abs(sin(f * 12.5664)); return mix(t2, mix(t1, t0, smoothstep(0.35, 0.85, b)), smoothstep(0.05, 0.35, b)); }
    if (k == 1) return mix(t1, t0, smoothstep(0.15, 0.6, 0.5 + 0.5 * cos(f * 44.0)));
    if (k == 2) return mix(t1, t0, step(0.5, fract(f * 4.0 + 0.5)));
    if (k == 3) { vec3 c = f < 0.34 ? t0 : t1; vec2 e = vec2((f - 0.66) * 5.0, (abs(a) - 0.75) * 1.5); float d = length(e); return d < 0.26 ? t1 : d < 0.62 ? t2 : d < 0.8 ? t0 : c; }
    if (k == 4) { if (f < 0.34) return t1; float s = sin((f - 0.67) * 14.0) * 0.35 + ax; return s < 0.34 ? t0 : s < 0.48 ? t2 : s > 0.86 ? t0 : t1; }
    if (k == 5) { if (f < 0.28) return t1; float v = f + ax * 0.30; return ax > 0.84 ? t2 : v > 0.58 && v < 0.68 ? t2 : ax < 0.07 ? t1 : t0; }
    if (k == 6) { float v = fract((f - ax * 0.22) * 7.0); return ax < 0.08 ? t2 : v < 0.16 ? t1 : ax > 0.88 ? t1 : mix(t0, t1, ax * 0.35); }
    if (k == 7) { if (f < 0.42) return mix(t2, t1, step(0.55, 0.5 + 0.5 * cos(f * 41.0))); return mix(t0, t1, smoothstep(0.2, 1.0, ax)); }
    if (k == 8) { float q = f * 0.85 + ax * 0.55 + 0.08 * sin(f * 20.0 - time * 12.0); return q < 0.42 ? t0 : q < 0.8 ? mix(t0, t1, smoothstep(0.42, 0.52, q)) : mix(t1, t2, smoothstep(0.8, 0.95, q)); }
    if (k == 9) { float r = abs(fract(x * 3.0 + 0.5) - 0.5) * 2.0; return f > 0.9 || ax > 0.95 ? t0 : r < 0.24 ? t2 : mix(t1, t0, smoothstep(0.2, 0.9, f)); }
    float g = floor((a + 3.1416) / 0.7854), h = fract(g * 0.37 + step(0.5, f) * 0.5 + time * 0.08); vec3 rb = 0.5 + 0.5 * cos(6.2832 * (h + vec3(0.0, 0.33, 0.67)));
    return f < 0.18 ? t1 : mix(rb, t0, 0.06 + 0.2 * step(0.5, fract(g * 0.5)));
  }`;
