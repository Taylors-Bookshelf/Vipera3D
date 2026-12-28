// One snake: a satin, scaled body drawn along its path, a species tail tip on the end, and a species head.
import * as T from 'three';
import * as C from './config.js';
import { arc, cross, norm } from './sim.js';
import { time, col, ramp, Kit, FINISH } from './look.js';
import { headOf, headMaterial } from './head.js';
import { TAILS, TAIL_GLSL } from './tail.js';
const { R, clamp, lerp } = C, v3 = (a, k = 1) => new T.Vector3(a[0] * k, a[1] * k, a[2] * k);

const RINGS = 408, TAIL = 32, SIDES = 14, COLS = SIDES + 1;     // the last TAIL rings shape the tail tip
const COS = [], SIN = [], ANG = []; for (let j = 0; j < COLS; j++) { const a = -Math.PI / 2 + j / SIDES * Math.PI * 2; COS.push(Math.cos(a)); SIN.push(Math.sin(a)); ANG.push(-Math.PI + j / SIDES * Math.PI * 2); }
const index = []; for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const a = i * COLS + j; index.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); }
const PATTERN = { bands: 0, stripe: 1, diamond: 2, speckle: 3, flow: 4, chevron: 5, hourglass: 6, nebula: 7 };

// Pattern colours are picked per scale, so every band and diamond has a scaly edge.
function skinMaterial(k, tail) {
  const m = new T.MeshToonMaterial({ gradientMap: ramp }), ink = k.ink ? col(k.ink) : col(k.colors[1]).lerp(col('#0d0618'), 0.62), cs = Array.from({ length: 6 }, (_, i) => col(k.colors[i % k.colors.length]));
  const rim = col(k.rim || k.colors[k.glow ? k.colors.length - 1 : 0]).lerp(col('#ffffff'), 0.25);
  const u = m.userData.u = { uTime: time, uCol: { value: cs }, uN: { value: k.colors.length }, uKind: { value: PATTERN[k.pattern] }, uBelly: { value: col(k.belly) }, uInk: { value: ink }, uGlow: { value: k.glow || 0 },
    uRim: { value: rim.multiplyScalar(0.6) }, uRattle: { value: 0 }, uTail: { value: tail.id }, uTip: { value: tail.tip.map(c => col(c)) }, uLit: { value: tail.lit || 0 }, uFlash: { value: new T.Color(0, 0, 0) }, uArmor: { value: 0 }, uRush: { value: 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 suv; varying vec3 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = suv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vS; uniform float uTime, uGlow, uRattle, uLit, uArmor, uRush; uniform vec3 uCol[6], uTip[3], uBelly, uRim, uFlash, uInk; uniform int uN, uKind, uTail;
      ${TAIL_GLSL}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      vec3 pick(float i){ return uCol[int(mod(i, float(uN)))]; }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      // u: distance along the body in body radii; a: angle from the spine; id: the scale
      vec3 skin(float u, float a, vec2 id){
        float s = abs(a);
        if (uKind == 0) { float b = u / 1.15, f = abs(fract(b) - 0.5); vec3 c = pick(floor(b)), n = pick(floor(b) + (fract(b) > 0.5 ? 1.0 : -1.0)); return distance(c, n) > 0.1 && f > 0.40 ? mix(c, uInk, 0.55) : c; }
        if (uKind == 1) { if (s < 0.30) return s > 0.12 ? uCol[1] : uGlow > 0.0 ? mix(uCol[1], vec3(1.0), 0.4) : mix(uCol[1], uCol[0], 0.55); if (s < 0.52) return uCol[1]; if (s < 0.68) return uInk; float d = length(vec2(fract(u / 1.3) - 0.5, (s - 1.12) * 1.5)); return d < 0.24 ? uCol[1] : uCol[0]; }
        if (uKind == 2) { float d = abs(fract(u / 2.8) - 0.5) * 2.0 + s * 0.62, e = abs(fract(u / 2.8 + 0.5) - 0.5) * 2.0 + abs(s - 1.35) * 1.3; return d < 0.30 ? mix(uCol[1], uCol[0], 0.45) : d < 0.64 ? uCol[1] : d < 0.80 ? uInk : e < 0.36 ? uCol[1] : uCol[0]; }
        if (uKind == 3) { float n = noise(vec2(u * 0.95, a * 1.5 + 9.0)) + 0.25 * noise(vec2(u * 2.6, a * 3.4)), m = n - 0.62; return m > 0.05 ? (m > 0.30 ? mix(uCol[1], uCol[0], 0.55) : uCol[1]) : m > -0.05 ? uInk : uCol[0]; }
        if (uKind == 5) { float f = fract((u + s * 0.85) / 2.3); return f < 0.20 ? pick(3.0) : f < 0.27 || f > 0.93 ? uInk : uCol[f > 0.6 ? 2 : 0]; }
        if (uKind == 6) { float f = abs(fract(u / 3.0) - 0.5) * 2.0, h = 0.20 + 0.44 * f * f, w = abs(fract(u / 3.0 + 0.5) - 0.5) * 2.0; if (s < h) return f > 0.72 ? mix(uCol[0], vec3(1.0), 0.55) : uCol[0] * 1.12; if (s < h + 0.14) return uInk; float tri = (s - 0.62) / 0.9; return w < tri * 0.95 ? (w < tri * 0.95 - 0.2 ? uCol[1] : uInk) : mix(uCol[0], uCol[1], 0.25); }
        if (uKind == 7) { float n = noise(vec2(u * 0.55 - uTime * 0.12, a * 0.9)), q = noise(vec2(u * 0.8 + 7.0, a * 1.3 + uTime * 0.1)); vec3 c = mix(uCol[0], uCol[1], smoothstep(0.42, 0.78, n)); c = mix(c, uCol[2], smoothstep(0.55, 0.85, q) * 0.85); return hash(id) > 0.93 ? vec3(1.0, 0.98, 0.9) * (0.75 + 0.4 * sin(uTime * 3.0 + hash(id.yx) * 40.0)) : c; }
        float f = u / 1.8 - uTime * 1.1 + 0.25 * sin(a * 2.0 + u); return mix(pick(floor(f) + 600.0), pick(floor(f) + 601.0), smoothstep(0.15, 0.85, fract(f)));
      }`)
      .replace('#include <color_fragment>', `
        float back = 1.0 - smoothstep(1.75, 1.95, abs(vS.y)), tail = step(0.5, vS.z);
        // Rounded scales in rows, each lying over the one behind it, like roof tiles
        vec2 p = vec2(vS.y / PI * 7.0, vS.x * 2.0), ctr = vec2(0.0), off = vec2(0.0); float edge = 1.0, fw = max(fwidth(p.x) * step(fwidth(p.x), 3.0), fwidth(p.y)), crisp = 1.0 - smoothstep(0.14, 0.42, fw);
        for (int n = 1; n > -3; n--) { float row = floor(p.y / 0.5) + float(n), sh = mod(row, 2.0) * 0.5; vec2 c = vec2(floor(p.x - sh + 0.5) + sh, row * 0.5), d = p - c; float l = length(d * vec2(1.0, d.y > 0.0 ? 0.86 : 1.0)) / 0.60; if (l < 1.0) { ctr = c; off = d; edge = 1.0 - l; } }
        float tint = hash(ctr), flank = smoothstep(0.7, 1.75, abs(vS.y));
        vec3 body = skin(ctr.y / 2.0, ctr.x / 7.0 * PI, ctr);
        body *= mix(1.0, (0.93 + 0.14 * tint) * mix(0.52, 1.0, smoothstep(0.0, 0.20, edge)) * (1.0 - 0.22 * off.y) + 0.10 * smoothstep(0.10, 0.0, abs(off.x)) * smoothstep(0.1, 0.4, edge), crisp);
        body *= 1.06 - 0.24 * flank;
        vec3 belly = uBelly * (0.86 + 0.14 * smoothstep(0.1, 0.2, abs(fract(vS.x * 1.6) - 0.5)));
        vec3 tip = vS.x < 0.07 ? uInk * 0.6 : tipSkin(uTail, vS.x, vS.y, sin(vS.y), uTip[0], uTip[1], uTip[2], uTime);   // a dark collar marks where the edible part starts
        diffuseColor.rgb = mix(mix(belly, body, back), tip, tail);`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 e1 = dFdx(-vViewPosition), e2 = dFdy(-vViewPosition); vec2 t1 = dFdx(p), t2 = dFdy(p); float det = t1.x * t2.y - t2.x * t1.y;
          if (abs(det) > 1e-9 && fw < 0.5) { vec3 S = normalize((e1 * t2.y - e2 * t1.y) * sign(det)), Q = normalize((e2 * t1.x - e1 * t2.x) * sign(det)); normal = normalize(normal + (S * off.x * 0.85 + Q * (off.y * 0.75 + 0.10)) * crisp * back * (1.0 - tail)); } }`)
      .replace('#include <emissivemap_fragment>', `float gloss = 0.55; vec3 rimC = uRim;
        totalEmissiveRadiance += diffuseColor.rgb * (uGlow * (0.8 + 0.4 * hash(ctr)) * (1.0 - tail) + tail * (uRattle + uLit)) + vec3(1.0, 0.75, 0.25) * tail * uRattle * 0.35 + uFlash;
        if (uRush > 0.0) totalEmissiveRadiance += vec3(1.0, 0.82, 0.25) * uRush * (1.0 - tail) * smoothstep(0.75, 1.0, fract(vS.x * 0.16 - uTime * 2.4));
        if (uArmor > 0.0) { float e = smoothstep(0.16, 0.0, edge); totalEmissiveRadiance += vec3(0.25, 0.65, 1.0) * uArmor * (0.03 + 0.22 * e * crisp); rimC += vec3(0.1, 0.35, 0.7) * uArmor; }`)
      .replace('#include <opaque_fragment>', FINISH);
  };
  m.customProgramCacheKey = () => 'skin'; return m;
}

const tongueGeo = (() => { const k = new Kit(); k.add(new T.BoxGeometry(0.12, 0.04, 0.8), '#ff3f6c', { at: [0, 0, 0.3], glow: 0.3 }); for (const s of [1, -1]) k.add(new T.BoxGeometry(0.08, 0.04, 0.4), '#ff3f6c', { at: [s * 0.1, 0, 0.82], rot: [0, s * 0.5, 0], glow: 0.3 }); return k.build(); })();
// The shield: a glowing skin just outside the whole snake, head, horns and tail, brightest at its outline, with light
// running down the body. Drawn twice: first depth only, so overlapping coils show one clean layer.
const auraVert = body => `${body ? 'attribute vec3 suv;' : ''} uniform float uPad; varying vec3 n, v; varying float d; void main(){ float tip = 1.0; ${body ? 'if (suv.z > 0.5) tip = sqrt(max(0.0, 1.0 - pow(suv.x, 5.0))); d = suv.z > 0.5 ? 40.0 + suv.x * 3.0 : suv.x;' : 'd = -position.z;'} n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position + normal * uPad * tip, 1.0); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`;
const auraFrag = 'varying vec3 n, v; varying float d; uniform float uTime; void main(){ float k = 1.0 - abs(dot(normalize(n), normalize(v))), f = pow(k, 2.6), w = smoothstep(0.88, 1.0, sin(d * 0.9 + uTime * 6.0)); gl_FragColor = vec4(mix(vec3(0.10, 0.50, 1.0), vec3(0.45, 0.90, 1.0), f) * (0.07 + f * 1.25 + w * 0.16), 1.0); }';
const auraMats = body => { const uniforms = { uTime: time, uPad: { value: 0.2 } }, vertexShader = auraVert(body), o = { uniforms, vertexShader, fragmentShader: auraFrag }; return [new T.ShaderMaterial({ ...o, colorWrite: false }), new T.ShaderMaterial({ ...o, transparent: true, depthWrite: false, blending: T.AdditiveBlending })]; };
export class SnakeMesh {
  constructor(s) {
    const k = s.skin; this.s = s; this.bulges = []; this.lastGulp = 0; this.shiver = 0.35; this.jaw = 0;
    const g = this.geo = new T.BufferGeometry(); g.setIndex(index);
    for (const n of ['position', 'normal', 'suv']) { const a = new T.BufferAttribute(new Float32Array(RINGS * COLS * 3), 3); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); }
    this.tip = TAILS[k.tail] || TAILS.rattle; this.mat = skinMaterial(k, this.tip); const body = this.body = new T.Mesh(g, this.mat); body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
    const { up, low, tex, long } = headOf(k, s.boss);
    this.headMat = headMaterial(k, tex, s.boss); this.lid = 0.6; this.mood = 0; this.slit = !!(k.slit || s.boss); this.nose = long - 0.95;
    const head = this.head = new T.Group(), add = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; head.add(m); return m; };
    add(up, this.headMat); this.lower = add(low, this.headMat); this.lower.position.set(0, -0.02, 0); this.tongue = add(tongueGeo, this.headMat); this.tongue.position.set(0, -0.2, this.nose - 0.3); this.tongue.castShadow = false;
    this.auras = []; this.padBody = auraMats(true); this.padHead = auraMats(false);
    const cover = (geo, mats, to) => mats.forEach((m, i) => { const x = new T.Mesh(geo, m); x.frustumCulled = false; x.renderOrder = 4 + i; m.transparent = true; x.visible = false; to.add(x); this.auras.push(x); });
    cover(up, this.padHead, head); cover(low, this.padHead, this.lower);
    this.group = new T.Group(); this.group.add(body, head); cover(g, this.padBody, this.group); this.r = s.r; this.len = s.len; this.cx = new Float32Array(RINGS * 5); this.wide = new Float32Array(TAIL);
  }
  // reach: how far from the camera's centre things can be on screen. me: the player, to light up tail tips worth biting.
  update(dt, t, camP, reach, me) {
    const s = this.s; this.r = lerp(this.r, s.r, 1 - Math.exp(-9 * dt)); this.len = s.len < this.len ? s.len : lerp(this.len, s.len, 1 - Math.exp(-9 * dt));
    const vis = this.group.visible = s.alive && arc(s.p, camP) < reach + this.len; if (!vis) return;
    const r = this.r, len = this.len, rat = Math.min(s.rattle, len * 0.4), main = len - rat, n0 = clamp(Math.ceil(main / (0.3 * r)) + 1, 10, RINGS - TAIL), n = n0 + TAIL;
    const q = [0, 0, 0, 0], c = this.cx, A = this.geo.attributes, P = A.position.array, N = A.normal.array, U = A.suv.array;
    // Swallowed food travels down the body as a bulge.
    if (s.gulp > this.lastGulp + 0.2 && this.bulges.length < 5) this.bulges.push({ d: 0, a: s.gulp > 0.8 ? 0.24 : 0.13 }); this.lastGulp = s.gulp;
    for (const b of this.bulges) b.d += dt * (16 + r * 6); this.bulges = this.bulges.filter(b => b.d < main * 0.8);
    const grown = 1 - s.tail / C.RATTLE_GROW, tip = this.tip, unit = Math.max(r * 0.42, 0.24) * lerp(0.35, 1, grown);
    for (let i = 0; i < n; i++) {
      const tail = i >= n0, f = tail ? (i - n0 + 1) / TAIL : 0, d = tail ? main + f * rat * Math.max(0.15, grown) : i / (n0 - 1) * main; s.at(d, q);
      let w = r * C.taper(Math.min(d / len, tail ? 1 : 0.95));
      if (tail) { const e = Math.min(1, f / 0.07), side = tip.side(f, t); this.wide[i - n0] = unit * (e < 1 ? 0.95 : side); w = unit * (e < 1 ? 0.95 : tip.high ? Math.min(side, tip.high(f)) : side); }
      else { if (d < r * 3.4) { const e = d / (r * 3.4); w *= lerp(0.72, 1, e * e * (3 - 2 * e)); } for (const b of this.bulges) { const z = (d - b.d) / (r * 1.1); if (z * z < 6) w *= 1 + b.a * Math.exp(-z * z); } }
      const h = R + q[3] + (tail ? Math.max(w * 0.8, unit * 0.4) : w * 0.8), o = i * 5; c[o] = q[0] * h; c[o + 1] = q[1] * h; c[o + 2] = q[2] * h; c[o + 3] = i === n - 1 ? 0.01 : w; c[o + 4] = d;
    }
    this.relax(n0, main / (n0 - 1), r); this.cross(n0, main / (n0 - 1), r);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 5, b = Math.min(n - 1, i + 1) * 5, o = i * 5, d = c[o + 4], tail = i >= n0;
      const ux = c[o], uy = c[o + 1], uz = c[o + 2], ul = 1 / Math.hypot(ux, uy, uz), up0 = ux * ul, up1 = uy * ul, up2 = uz * ul, dx = c[a] - c[b], dy = c[a + 1] - c[b + 1], dz = c[a + 2] - c[b + 2];
      let s0 = up1 * dz - up2 * dy, s1 = up2 * dx - up0 * dz, s2 = up0 * dy - up1 * dx; const sl = 1 / (Math.hypot(s0, s1, s2) || 1); s0 *= sl; s1 *= sl; s2 *= sl;
      const w = c[o + 3], f = tail ? (i - n0 + 1) / TAIL : 0, W = tail && i < n - 1 ? this.wide[i - n0] : w, flat = tail && W > w * 1.05 ? w / W : 1, shake = tail ? Math.sin(t * tip.wag[0] - f * 3.5) * tip.wag[1] * Math.min(1, f * 2) * r * this.shiver : 0, wig = Math.sin(d / r * 0.9 + t * 7) * 0.13 * r * clamp(d / (3 * r) - 0.4, 0, 1) + shake, uu = tail ? f : d / r;
      // On the inside of a tight bend the skin stops short of the centre of the turn, so it never crosses over itself.
      let inL = 1e9, inR = 1e9; if (i > 0 && i < n0 - 1) { const e = o - 5, h = o + 5, ax = c[o] - c[e], ay = c[o + 1] - c[e + 1], az = c[o + 2] - c[e + 2], bx = c[h] - c[o], by = c[h + 1] - c[o + 1], bz = c[h + 2] - c[o + 2], la = Math.hypot(ax, ay, az) || 1, lb = Math.hypot(bx, by, bz) || 1, k = ((bx / lb - ax / la) * s0 + (by / lb - ay / la) * s1 + (bz / lb - az / la) * s2) * 2 / (la + lb); if (k > 1e-4) inR = 0.72 / k; else if (k < -1e-4) inL = -0.72 / k; }
      for (let j = 0; j < COLS; j++) {
        const v = (i * COLS + j) * 3, x = COS[j], y = SIN[j], nl = 1 / Math.hypot(x * flat, y), nx = x * flat * nl, ny = y * nl, px = clamp(x * W, -inL, inR) + wig, py = y * w;
        N[v] = s0 * nx + up0 * ny; N[v + 1] = s1 * nx + up1 * ny; N[v + 2] = s2 * nx + up2 * ny; P[v] = ux + s0 * px + up0 * py; P[v + 1] = uy + s1 * px + up1 * py; P[v + 2] = uz + s2 * px + up2 * py; U[v] = uu; U[v + 1] = ANG[j]; U[v + 2] = tail ? 1 : 0;
      }
    }
    this.geo.setDrawRange(0, (n - 1) * SIDES * 6); for (const k of ['position', 'normal', 'suv']) { const at = A[k]; at.clearUpdateRanges(); at.addUpdateRange(0, n * COLS * 3); at.needsUpdate = true; }
    // The head follows the slope of the first bit of body.
    const w = clamp(Math.round(r / (main / (n0 - 1))), 1, n0 - 1) * 5, y0 = v3(s.p), z = new T.Vector3(c[0] - c[w], c[1] - c[w + 1], c[2] - c[w + 2]).normalize().lerp(v3(s.h), 0.5).normalize(), x = new T.Vector3().crossVectors(y0, z).normalize(), y = new T.Vector3().crossVectors(z, x);
    this.head.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); this.head.position.set(c[0], c[1], c[2]);
    const g = 1.22 + s.gulp * 0.1; this.head.scale.set(r * g, r * g, r * (1.22 + s.gulp * 0.04)); this.head.rotateX(-0.2);        // chin up, so the face shows from above
    const bs = s.boss && s.brain.state, wind = bs === 'windup', open = wind || bs === 'charge' ? 0.75 : bs === 'tired' ? 0.3 : s.gulp > 0.05 ? s.gulp * 0.7 : 0;
    this.jaw = lerp(this.jaw, open, 1 - Math.exp(-22 * dt)); this.lower.rotation.x = this.jaw; this.lower.position.y = -0.02 - this.jaw * 0.12;
    const fl = (t * 0.9 + s.id * 0.37) % 1.6; this.tongue.visible = fl < 0.42 || bs === 'tired'; this.tongue.rotation.x = Math.sin(t * 34) * 0.3; this.tongue.scale.z = bs === 'tired' ? 1.3 : Math.sin(Math.min(1, fl / 0.42) * Math.PI) + 0.05;
    // Eyes: they look into a turn, blink, narrow at prey, and go wide next to something bigger.
    const H = this.headMat.userData.u; let mood = s.boss ? 0.9 : 0.25; if (me && me !== s && !s.boss && me.alive && arc(s.p, me.p) < 16 + me.r * 3) mood = me.level > s.level ? -1 : 0.8; if (s.stun > 0 || s.hurt > 0 || bs === 'tired') mood = -1;
    this.mood = lerp(this.mood, mood, 1 - Math.exp(-7 * dt)); const bl = (t * 0.31 + s.id * 0.618) % 1, blink = bl < 0.035 ? Math.sin(bl / 0.035 * Math.PI) : 0, M = this.mood;
    H.uLid.value.set(lerp(0.86 - M * 0.2, -0.75, blink), -0.2 - M * 0.16, lerp(0.95 - Math.max(0, M) * 0.12, 0.72, blink)); H.uPupil.value.set(this.slit ? 0.2 - M * 0.07 : 0.46 - M * 0.08, this.slit ? 0.8 : 0.5 - M * 0.06);
    H.uLook.value.x = lerp(H.uLook.value.x, clamp(Math.abs(s.turn || 0) * 0.05, 0, 0.16), 1 - Math.exp(-8 * dt));
    // The blue shield means Armor and nothing else, and it flickers when about to run out.
    const shield = s.power.armor > 0 && (s.power.armor > 2.5 || Math.sin(t * 18) > -0.3); for (const x of this.auras) x.visible = shield; const pad = 0.13 + r * 0.2; this.padBody[0].uniforms.uPad.value = pad; this.padHead[0].uniforms.uPad.value = pad * 1.35 / (r * 1.22);
    // Lights: a tail tip you may bite glows softly and moves more; hits flash; a wind-up burns red.
    const prey = me && me !== s && me.alive && s.alive && s.level >= me.level && s.level > 1 && s.tail <= 0 && !s.armored; this.shiver = prey ? 1 : 0.35;
    const u = this.mat.userData.u; u.uRattle.value = prey ? 0.55 + 0.35 * Math.sin(t * 5) : 0; u.uArmor.value = shield ? 1 : 0; u.uRush.value = s.power.speed > 0 || bs === 'charge' ? 1 : 0;
    const f = this.headMat.userData.u.uFlash.value; if (s.hurt > 0) f.setRGB(0.75, 0.3, 0.3); else if (wind) { const k = Math.sin(t * 32) > 0 ? 0.75 : 0.08; f.setRGB(k, k * 0.12, 0); } else f.setRGB(0, 0, 0); u.uFlash.value.copy(f);
  }
  // Rounds off sharp corners in the path (a bounce, a flick of the stick) over about a body's width. The head and tail stay put.
  relax(n, gap, r) {
    const c = this.cx, turns = Math.min(40, Math.round(2 * (0.85 * r / gap) ** 2));
    for (let k = 0; k < turns; k++) { let x = c[0], y = c[1], z = c[2]; for (let i = 1; i < n - 1; i++) { const o = i * 5, a = c[o], b = c[o + 1], d = c[o + 2]; c[o] = (x + 2 * a + c[o + 5]) / 4; c[o + 1] = (y + 2 * b + c[o + 6]) / 4; c[o + 2] = (z + 2 * d + c[o + 7]) / 4; x = a; y = b; z = d; } }
  }
  // Where a snake crosses itself, the newer stretch arches over the older one instead of sinking into it.
  cross(n, gap, r) {
    const c = this.cx, skip = Math.ceil(r * 4 / gap), spread = Math.max(2, Math.ceil(r * 3.2 / gap)), up = this.up ||= new Float32Array(RINGS); up.fill(0, 0, n);
    for (let i = 0; i < n - skip; i += 2) {
      let lift = 0; const a = i * 5;
      for (let j = i + skip; j < n; j += 2) { const b = j * 5, reach = (c[a + 3] + c[b + 3]) * 1.25, x = c[a] - c[b], y = c[a + 1] - c[b + 1], z = c[a + 2] - c[b + 2], d2 = x * x + y * y + z * z; if (d2 < reach * reach) { const t = Math.min(1, (reach - Math.sqrt(d2)) / (reach * 0.55)); lift = Math.max(lift, c[b + 3] * 1.9 * t * t * (3 - 2 * t)); } }
      if (lift > 0) for (let k = Math.max(0, i - spread); k <= Math.min(n - 1, i + spread); k++) { const f = (k - i) / (spread + 1); up[k] = Math.max(up[k], lift * (1 - f * f) ** 2); }
    }
    this.lift = up[0]; for (let i = 0; i < n; i++) if (up[i]) { const o = i * 5, m = 1 + up[i] / Math.hypot(c[o], c[o + 1], c[o + 2]); c[o] *= m; c[o + 1] *= m; c[o + 2] *= m; }
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.headMat.dispose(); for (const m of [...this.padBody, ...this.padHead]) m.dispose(); }
}
