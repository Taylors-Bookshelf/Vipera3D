// Builds a world: the planet, its props and ramps, and the panorama behind it. The Circuit Board's own look is here;
// the other fourteen come from themes.js and props.js.
import * as T from 'three';
import * as C from './config.js';
import { seeded, norm, dot, cross, tangent, anyTangent, spin, along, lattice, clear } from './sim.js';
import { time, col, ramp, partMaterial, Kit, slab, lathe, FINISH } from './look.js';
import { board, backdrop, softDot } from './paint.js';
import { atlas } from './ground.js';
import { sky } from './sky.js';
import { PROPS } from './props.js';
import { ramp as slopes } from './ramps.js';
import { THEMES } from './themes.js';
const { R, lerp } = C, v3 = (a, k = 1) => new T.Vector3(a[0] * k, a[1] * k, a[2] * k);
const box = new T.BoxGeometry(1, 1, 1), cyl = new T.CylinderGeometry(1, 1, 1, 28), ball = new T.SphereGeometry(1, 20, 14);

const basis = new T.Matrix4();
export function place(obj, p, fwd, h = 0) {                 // stand obj on the ground, local +x along fwd
  const x = v3(fwd), y = v3(p), z = new T.Vector3().crossVectors(x, y); basis.makeBasis(x, y, z);
  obj.quaternion.setFromRotationMatrix(basis); obj.position.copy(v3(p, R + h)); return obj;
}

// --- Ground --------------------------------------------------------------------------------
// Six square boards joined at gold-edged seams, with light running along the traces.
function circuit(lite) {
  const { map, lit } = board(lite ? 1024 : 2048), mat = new T.MeshToonMaterial({ map, gradientMap: ramp });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: time, uLit: { value: lit } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 face; varying vec2 vFace; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = face; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uTime; uniform sampler2D uLit; varying vec2 vFace; varying vec3 vP;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 lm = texture2D(uLit, vMapUv).rgb; lm.rb /= max(lm.g, 0.02); vec3 q = vP * 0.045;
        float cloud = sin(q.x * 2.1 + sin(q.y * 1.7)) * sin(q.y * 1.9 + sin(q.z * 2.3)) * sin(q.z * 2.0 + sin(q.x * 1.3));
        diffuseColor.rgb *= 1.0 + cloud * 0.28; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.20, 0.33), saturate(cloud) * 0.35);
        float edge = (1.0 - max(abs(vFace.x), abs(vFace.y))) * 47.0, seam = 1.0 - smoothstep(0.32, 0.4, edge), rail = smoothstep(0.4, 0.46, edge) * (1.0 - smoothstep(0.8, 0.88, edge));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.33, 0.12), rail); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01, 0.06, 0.10), seam);`)
      .replace('#include <emissivemap_fragment>', `float gloss = 0.0; vec3 rimC = vec3(0.16, 0.42, 0.55);
        float ph = fract(uTime * 0.13 + lm.b), run = smoothstep(0.16, 0.0, abs(ph * 1.5 - 0.2 - lm.r)) * step(lm.r, ph * 1.5 - 0.2) + 0.05;
        totalEmissiveRadiance += vec3(0.10, 0.62, 0.52) * lm.g * run * (1.0 - rail) * (1.0 - seam) + vec3(0.05, 0.75, 0.7) * smoothstep(0.12, 0.0, edge) * 0.6;`)
      .replace('#include <opaque_fragment>', FINISH);
  };
  const g = new T.Group(), n = 40;
  for (const a of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const u = anyTangent(a), w = cross(a, u), geo = new T.PlaneGeometry(2, 2, n, n), pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, face = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const fx = pos.getX(i), fy = pos.getY(i), x = Math.tan(fx * Math.PI / 4), y = Math.tan(fy * Math.PI / 4), p = norm([0, 1, 2].map(k => a[k] + u[k] * x + w[k] * y));
      face[i * 2] = fx; face[i * 2 + 1] = fy; uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 2); pos.setXYZ(i, p[0] * R, p[1] * R, p[2] * R); nor.setXYZ(i, ...p);
    }
    geo.setAttribute('face', new T.BufferAttribute(face, 2)); geo.computeBoundingSphere(); const m = new T.Mesh(geo, mat); m.receiveShadow = true; g.add(m);
  }
  return g;
}
// Thin bright air around the edge of the planet.
function air(color) {
  const c = col(color); return new T.Mesh(new T.SphereGeometry(R * 1.12, 72, 48), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uC: { value: c } },
    vertexShader: 'varying vec3 n, v; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = normalize(p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n, v; uniform vec3 uC; void main(){ float f = saturate(dot(normalize(n), normalize(v))); gl_FragColor = vec4(uC * pow(f / 0.45, 3.0) * 0.55, 1.0); }'.replace('saturate(', 'max(0.0, ') }));
}

// --- Props ---------------------------------------------------------------------------------
// Soft shadow, component outline and coloured light on the ground around each obstacle, all in one mesh.
function decals(list, glows, ring) {
  const pos = [], q = [], b = [], tint = [], idx = [], n = 8;
  list.forEach((o, i) => {
    const hx = o.type === 'circle' ? 0 : o.hx, hy = o.type === 'circle' ? 0 : o.hy, r = o.type === 'circle' ? o.rad : 0, W = hx + r + 3.4, H = hy + r + 3.4, base = pos.length / 3, c = glows[i] ? col(glows[i]) : { r: 0, g: 0, b: 0 };
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { const X = lerp(-W, W, x / n), Y = lerp(-H, H, y / n), p = norm([0, 1, 2].map(k => o.c[k] + (o.u[k] * X + o.v[k] * Y) / R)); pos.push(p[0] * (R + 0.05), p[1] * (R + 0.05), p[2] * (R + 0.05)); q.push(X, Y); b.push(hx, hy, r); tint.push(c.r, c.g, c.b); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = base + y * (n + 1) + x; idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
  });
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['q', q, 2], ['b', b, 3], ['tint', tint, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uTime: time, uRing: { value: ring ? col(ring) : new T.Color(0, 0, 0) } },
    vertexShader: 'attribute vec2 q; attribute vec3 b, tint; varying vec2 vQ; varying vec3 vB, vT; void main(){ vQ = q; vB = b; vT = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vQ; varying vec3 vB, vT; uniform float uTime; uniform vec3 uRing;
      void main(){ vec2 k = abs(vQ) - vB.xy; float d = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - vB.z;
        float dark = 0.62 * exp(-max(d, 0.0) * 1.7), ring = smoothstep(0.07, 0.02, abs(d - 1.15)) * 0.42, fade = 1.0 - smoothstep(2.4, 3.3, d);
        vec3 light = vT * exp(-max(d, 0.0) * 0.9) * (0.62 + 0.16 * sin(uTime * 2.2 + vB.z * 40.0 + vT.r * 5.0)) * fade;
        gl_FragColor = vec4(uRing * ring + light, dark * fade); }` }));
  m.frustumCulled = false; m.renderOrder = 1; return m;
}

const INK = '#27303f', INK2 = '#3b485c', STEEL = '#d5dfe6', GOLD = '#e8b84a';
const build = {
  chip(k, o, i) {
    const w = o.hx * 2, d = o.hy * 2, h = o.h;
    if (i % 3 === 1) {                                     // processor with a metal lid
      k.add(slab(w, 0.8, d, 0.2, 0.08), '#1c7a5e', { shade: 0.35 }); k.add(slab(w * 0.9, 0.3, d * 0.9, 0.2, 0.05), GOLD, { at: [0, 0.75, 0], gloss: 0.9 });
      k.add(slab(w * 0.82, h - 1, d * 0.8, 0.45, 0.22), '#c3ced9', { at: [0, 1, 0], gloss: 1 }); k.add(slab(w * 0.42, 0.12, d * 0.4, 0.2, 0.04), '#e9f1f6', { at: [0, h - 0.02, 0], gloss: 1 });
      for (let j = 0; j < 3; j++) k.add(box, '#5fe9ff', { at: [0, h + 0.13, (j - 1) * 0.34], size: [w * (0.3 - j % 2 * 0.1), 0.05, 0.12], glow: 0.9 });
      return '#0c5a6a';
    }
    if (i % 3 === 2) {                                     // tall metal can on a dark base
      k.add(slab(w, 0.45, d, 0.3, 0.08), INK, { shade: 0.3 }); k.add(slab(w * 0.92, h - 0.3, d * 0.9, 1.1, 0.3), '#b9c6d6', { at: [0, 0.35, 0], gloss: 0.95, shade: 0.35 });
      k.add(slab(w * 0.76, 0.1, d * 0.7, 0.8, 0.04), '#dfe8ef', { at: [0, h, 0], gloss: 1 }); k.add(slab(w * 0.93, 0.3, d * 0.91, 1.1, 0.05), '#7a5cff', { at: [0, 0.9, 0], glow: 0.35, gloss: 0.6 }); return '#24126a';
    }
    k.add(slab(w, h, d, 0.28, 0.16), INK, { at: [0, 0.12, 0], gloss: 0.12, shade: 0.3 }); k.add(slab(w * 0.84, 0.1, d * 0.8, 0.2, 0.05), INK2, { at: [0, h + 0.1, 0], gloss: 0.12 });
    k.add(new T.CylinderGeometry(0.3, 0.3, 0.08, 18), '#7dffd0', { at: [-o.hx * 0.62, h + 0.22, o.hy * 0.55], glow: 1 });
    k.add(new T.TorusGeometry(Math.min(o.hx, o.hy) * 0.36, 0.1, 6, 28, 4.7), '#7dffd0', { at: [0.2, h + 0.24, 0], rot: [Math.PI / 2, 0, 0.7], glow: 0.45 });
    const n = Math.max(4, Math.round(w / 0.95));
    for (let j = 0; j < n; j++) for (const s of [1, -1]) { const x = lerp(-o.hx + 0.5, o.hx - 0.5, j / (n - 1)); k.add(box, STEEL, { at: [x, 0.95, s * (o.hy + 0.12)], size: [0.36, 0.16, 0.42], gloss: 1 }); k.add(box, STEEL, { at: [x, 0.5, s * (o.hy + 0.3)], size: [0.36, 0.95, 0.14], gloss: 1, shade: 0.4 }); k.add(box, STEEL, { at: [x, 0.1, s * (o.hy + 0.46)], size: [0.36, 0.14, 0.4], gloss: 1 }); }
    return '#06463f';
  },
  cap(k, o, i) {
    const r = o.rad, h = o.h;
    if (i % 4 === 3) {                                     // copper coil between two dark plates
      k.add(lathe([[0, 0], [r, 0], [r, 0.4], [r * 0.9, 0.55], [0, 0.55]]), INK, { shade: 0.3 });
      for (let j = 0; j < 6; j++) k.add(new T.TorusGeometry(r * 0.76, 0.3, 8, 30), j % 2 ? '#f08a45' : '#ff9d57', { at: [0, 0.85 + j * (h - 1.6) / 5, 0], rot: [Math.PI / 2, 0, 0], gloss: 1, size: [1, 1, (h - 1.4) / 6 / 0.52] });
      k.add(lathe([[0, 0.5], [r * 0.9, 0.5], [r, 0.35], [r, 0.1], [r * 0.9, 0], [0, 0]].reverse()), INK2, { at: [0, h - 0.5, 0], gloss: 0.6 }); k.add(new T.TorusGeometry(r * 0.45, 0.09, 6, 28), '#ffb36b', { at: [0, h + 0.02, 0], rot: [Math.PI / 2, 0, 0], glow: 0.8 }); return '#6a2c08';
    }
    const [a, b] = [['#3f7ff0', '#cfe2ff'], ['#8a4fe8', '#ecdcff'], ['#e5487e', '#ffdbe8']][i % 3];
    k.add(lathe([[0, 0], [r * 1.02, 0], [r * 1.02, 0.35], [r * 0.95, 0.42]]), INK, { shade: 0.2 });
    k.add(lathe([[r * 0.95, 0.35], [r, 0.5], [r, 0.95], [r * 0.9, 1.1], [r * 0.9, 1.2], [r, 1.35], [r, h - 0.3], [r * 0.93, h - 0.06], [r * 0.8, h]]), a, { gloss: 0.9, shade: 0.25 });
    k.add(new T.CylinderGeometry(r * 1.012, r * 1.012, h - 1.85, 14, 1, true, 0, 1.25), b, { at: [0, 1.4 + (h - 1.85) / 2, 0], gloss: 0.8 });
    for (let j = 0; j < 3; j++) k.add(new T.CylinderGeometry(r * 1.025, r * 1.025, 0.17, 8, 1, true, 0.35, 0.55), a, { at: [0, 1.85 + j * (h - 2.6) / 2, 0] });
    k.add(lathe([[0, 0.07], [r * 0.74, 0.07], [r * 0.82, 0]].reverse()), '#e6eef4', { at: [0, h - 0.02, 0], gloss: 1 });
    for (let j = 0; j < 3; j++) k.add(box, '#93a3b3', { at: [0, h + 0.05, 0], rot: [0, j * Math.PI / 3, 0], size: [r * 1.2, 0.03, 0.1] });
    return null;
  },
  heat(k, o) {
    k.add(slab(o.hx * 2, 0.7, o.hy * 2, 0.15, 0.08), '#4c58b8', { shade: 0.35, gloss: 0.7 });
    for (let j = 0; j < 8; j++) k.add(slab(0.4, o.h - 0.5, o.hy * 2 - 0.1, 0.12, 0.09), j % 2 ? '#8d9bf5' : '#7c8bee', { at: [lerp(-o.hx + 0.28, o.hx - 0.28, j / 7), 0.5, 0], gloss: 0.95 });
    k.add(box, '#7dffea', { at: [0, 0.72, 0], size: [o.hx * 1.8, 0.05, o.hy * 1.7], glow: 0.8 }); return '#0c4a5a';
  },
  // A squat block of gold header pins: square, matt and dark, nothing like food.
  pins(k, o, i) {
    const r = o.rad * 0.86, c = ['#2f3b54', '#5a2f4a', '#2a4a44'][i % 3]; k.add(slab(r * 2, 0.3, r * 2, 0.12, 0.06), '#141b2a', { shade: 0.2 }); k.add(slab(r * 1.84, o.h - 1, r * 1.84, 0.16, 0.12), c, { at: [0, 0.25, 0], gloss: 0.2, shade: 0.3 });
    for (const x of [1, -1]) for (const z of [1, -1]) { k.add(slab(0.62, 0.1, 0.62, 0.08, 0.03), '#0f1522', { at: [x * r * 0.44, o.h - 0.8, z * r * 0.44] }); k.add(slab(0.3, 1, 0.3, 0.05, 0.07), GOLD, { at: [x * r * 0.44, o.h - 0.9, z * r * 0.44], gloss: 1 }); } return null;
  },
};
const CIRCUIT = { big: build.chip, tall: build.cap, slot: build.heat, slim: build.pins };
const makers = arena => ({ ...(arena === 1 ? CIRCUIT : PROPS[arena]), ramp: (k, o, i) => slopes(k, arena, o, i, R) });
export function props(arena, list) {
  const mat = partMaterial(arena === 1 ? {} : { rim: THEMES[arena].air, rimAmount: 0.3 }), glows = [], turning = [], make = makers(arena), count = {}, shapes = new Map(), out = list.map(o => {
    const k = new Kit(), look = o.type === 'ramp' ? 'ramp' : o.look, i = count[look] = (count[look] ?? -1) + 1; glows.push(make[look](k, { seed: 1, ...o }, i));
    const m = new T.Mesh(k.build(), mat); m.castShadow = m.receiveShadow = true; place(m, o.c, o.u); m.userData.c = o.c;
    for (const [geo, color, at, speed, axis] of k.spin) { const id = geo.uuid + color; if (!shapes.has(id)) shapes.set(id, new Kit().add(geo, color, { gloss: 0.9 }).build()); const g = new T.Mesh(shapes.get(id), mat); g.castShadow = g.receiveShadow = true; g.position.set(...at); g.userData.speed = speed; g.userData.axis = axis || 'y'; m.add(g); turning.push(g); }
    return m;
  });
  return { meshes: out, turning, ground: decals(list, glows, THEMES[arena].ring) };
}

// Tiny flat parts soldered all over. Far lower than a snake, so they never read as obstacles.
export function clutter(arena, terrain, share) {
  const [make, count, tones] = THEMES[arena].clutter, n = Math.round(count * share), k = new Kit(); if (make) make(k); else k.add(slab(0.9, 0.16, 0.46, 0.06, 0.04), '#ffffff', { gloss: 0.5 }); if (!make) for (const s of [1, -1]) k.add(slab(0.2, 0.18, 0.5, 0.05, 0.04), '#ffffff', { at: [s * 0.42, 0, 0], gloss: 1 });
  const m = new T.InstancedMesh(k.build(), partMaterial({ rimAmount: 0.15 }), n), d = new T.Object3D(), rand = seeded(3); let i = 0;
  for (const s of lattice(n)) { let p = norm(s.map(x => x + (rand() - 0.5) * 0.12)); if (!clear(terrain, p, 1.4)) p = norm(s.map(x => x + (rand() - 0.5) * 0.2)); if (!clear(terrain, p, 1.4)) continue; const u = spin(anyTangent(p), p, arena === 1 ? Math.floor(rand() * 8) * Math.PI / 4 : rand() * 6.283); place(d, p, u); d.scale.setScalar((arena === 1 ? 0.65 : 0.8) + rand() * 0.5); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i++, col(tones[Math.floor(rand() * tones.length)])); }
  m.count = i; m.receiveShadow = true; m.frustumCulled = false; return m;
}

// --- Panorama ------------------------------------------------------------------------------
export function panorama(arena, lite) {
  const t = THEMES[arena], g = new T.Group(), rand = seeded(9 * arena), W = lite ? 2048 : 4096;
  const dome = new T.Mesh(new T.SphereGeometry(620, 48, 32), new T.MeshBasicMaterial({ map: arena === 1 ? backdrop(W) : sky(W, { seed: arena, ...t.sky }), side: T.BackSide, depthWrite: false })); dome.renderOrder = -2; g.add(dome);
  // Giant versions of the world's own things drifting in the distance, hazed towards the colour of the sky.
  const mat = partMaterial({ rim: arena === 1 ? '#c79bff' : t.air, rimAmount: 0.6 }), haze = mat.onBeforeCompile, tone = { value: col(t.haze || '#33196b') }; if (arena === 1) tone.value.setRGB(0.2, 0.1, 0.42);
  mat.onBeforeCompile = (s, r) => { haze(s, r); s.uniforms.uHaze = tone; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHaze;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uHaze, 0.5);\n#include <opaque_fragment>'); }; mat.customProgramCacheKey = () => 'far';
  const make = makers(arena), kinds = [['big', { hx: 4, hy: 3, h: 2.2 }, 0], ['tall', { rad: 2.2, h: 5 }, 0], ['tall', { rad: 2.2, h: 4.6 }, arena === 1 ? 3 : 1], ['big', { hx: 3.4, hy: 3.2, h: 2.4 }, 1], ['slot', { hx: 4, hy: 1.4, h: 3 }, 0], ['tall', { rad: 2, h: 5 }, 2], ['big', { hx: 3.6, hy: 3, h: 2.4 }, 2]].map(([look, o, i]) => { const k = new Kit(); make[look](k, { seed: 5, ...o }, i); return k.build(); });
  g.userData.drift = lattice(lite ? 24 : 40).map((s, i) => { const m = new T.Mesh(kinds[i % kinds.length], mat), p = norm(s.map(x => x + (rand() - 0.5) * 0.3)); m.position.copy(v3(p, 340 + rand() * 170)); m.rotation.set(rand() * 6, rand() * 6, rand() * 6); m.scale.setScalar(5 + rand() * 9); m.userData.w = (rand() - 0.5) * 0.12; g.add(m); return m; });
  if (arena > 1) return g;
  const n = 420, pos = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const p = norm([rand() - 0.5, rand() - 0.5, rand() - 0.5]), d = 300 + rand() * 260, k = col(['#ffffff', '#ffc9f0', '#a9f0ff', '#ffe2a8'][i % 4]); for (let j = 0; j < 3; j++) pos[i * 3 + j] = p[j] * d; c.set([k.r, k.g, k.b], i * 3); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(c, 3));
  g.add(new T.Points(geo, new T.PointsMaterial({ map: softDot(), size: 9, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending })));
  return g;
}

// --- Ground of the themed worlds -------------------------------------------------------------
// Natural ground is projected from three sides and blended, so it has no seams. Paved ground lies on six boards with a
// trimmed joint between them. Both get large soft patches of a second colour, and can glow or have shallow water.
function terrainMaterial(t, size) {
  const G = t.ground, { map, lit } = G.base(size), mat = new T.MeshToonMaterial({ map, gradientMap: ramp }), w = G.water || ['#000000', '#000000', '#000000'];
  mat.userData.lit = lit; const u = { uTime: time, uLit: { value: lit }, uScale: { value: 1 / (G.scale || 42) }, uTint: { value: col(G.tint[0]) }, uTintK: { value: G.tint[1] }, uGlow: { value: col(G.glow ? G.glow[0] : '#000000').multiplyScalar(G.glow ? G.glow[1] : 0) }, uRail: { value: col(G.rail || '#000000') }, uSeam: { value: col(G.seam || '#000000') }, uAir: { value: col(t.air) }, uW: { value: w.map(c => col(c)) } };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); const panel = G.panel ? 1 : 0;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 face; varying vec2 vFace; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = face; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uTime, uScale, uTintK; uniform sampler2D uLit; uniform vec3 uTint, uGlow, uRail, uSeam, uAir, uW[3]; varying vec2 vFace; varying vec3 vP; float wet = 0.0;`)
      .replace('#include <map_fragment>', `${panel ? 'vec4 base = texture2D(map, vMapUv); vec3 lm = texture2D(uLit, vMapUv).rgb;' : `
        vec3 bw = pow(abs(normalize(vP)), vec3(9.0)); bw /= bw.x + bw.y + bw.z; vec3 s3 = vP * uScale;
        vec4 base = texture2D(map, s3.yz) * bw.x + texture2D(map, s3.zx + 0.37) * bw.y + texture2D(map, s3.xy + 0.71) * bw.z;
        vec3 lm = texture2D(uLit, s3.yz).rgb * bw.x + texture2D(uLit, s3.zx + 0.37).rgb * bw.y + texture2D(uLit, s3.xy + 0.71).rgb * bw.z;`}
        diffuseColor *= base; vec3 q = vP * 0.045;
        float cloud = sin(q.x * 2.1 + sin(q.y * 1.7)) * sin(q.y * 1.9 + sin(q.z * 2.3)) * sin(q.z * 2.0 + sin(q.x * 1.3)), patchy = smoothstep(-0.1, 0.55, cloud + 0.18 * sin(vP.x * 0.31 + sin(vP.y * 0.27)) * sin(vP.z * 0.29));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uTint * 2.2 + uTint * 0.12, patchy * uTintK); diffuseColor.rgb *= 1.0 - 0.10 * cloud;
        ${G.water ? `float sea = cloud * -1.0 + 0.10 * sin(vP.x * 0.35 + uTime * 0.35) * sin(vP.y * 0.31 + vP.z * 0.33); wet = smoothstep(0.44, 0.46, sea);
          float foam = smoothstep(0.42, 0.44, sea) * (1.0 - smoothstep(0.46, 0.475, sea)) + 0.6 * smoothstep(0.012, 0.0, abs(sea - 0.505 - 0.012 * sin(uTime * 0.8)));
          vec3 rip = sin(vP * 1.4 + uTime * vec3(0.9, -0.7, 0.8) + 2.0 * sin(vP.yzx * 0.6)); float caus = smoothstep(0.72, 0.95, 1.0 - abs(rip.x + rip.y + rip.z) * 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(uW[1], uW[0], smoothstep(0.46, 0.75, sea)) + caus * 0.10, wet * 0.92); diffuseColor.rgb = mix(diffuseColor.rgb, uW[2], saturate(foam) * 0.8);` : ''}
        ${panel ? `float edge = (1.0 - max(abs(vFace.x), abs(vFace.y))) * 47.0, seam = 1.0 - smoothstep(0.32, 0.4, edge), rail = smoothstep(0.4, 0.46, edge) * (1.0 - smoothstep(0.95, 1.03, edge)), lip = smoothstep(0.95, 1.03, edge) * (1.0 - smoothstep(1.2, 1.7, edge));
          diffuseColor.rgb = mix(mix(diffuseColor.rgb * (1.0 - 0.3 * lip), uRail, rail), uSeam, seam); lm.g *= 1.0 - max(rail, seam);` : ''}`)
      .replace('#include <emissivemap_fragment>', `float gloss = wet * 0.5; vec3 rimC = uAir * 0.32;
        float beat = 0.55 + 0.45 * sin(uTime * 0.9 + lm.r * 9.0 + vP.x * 0.21) * sin(uTime * 0.5 + vP.y * 0.17 + vP.z * 0.13);
        totalEmissiveRadiance += uGlow * lm.g * (0.35 + 0.65 * beat);`)
      .replace('#include <opaque_fragment>', FINISH);
  };
  mat.customProgramCacheKey = () => 'ground' + (G.panel ? 'p' : 'n') + (G.water ? 'w' : ''); return mat;
}
function ball6(mat, per) {
  const g = new T.Group(), n = 40; for (const a of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const u = anyTangent(a), w = cross(a, u), geo = new T.PlaneGeometry(2, 2, n, n), pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, face = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { const fx = pos.getX(i), fy = pos.getY(i), x = Math.tan(fx * Math.PI / 4), y = Math.tan(fy * Math.PI / 4), p = norm([0, 1, 2].map(k => a[k] + u[k] * x + w[k] * y)); face[i * 2] = fx; face[i * 2 + 1] = fy; uv.setXY(i, uv.getX(i) * per, uv.getY(i) * per); pos.setXYZ(i, p[0] * R, p[1] * R, p[2] * R); nor.setXYZ(i, ...p); }
    geo.setAttribute('face', new T.BufferAttribute(face, 2)); geo.computeBoundingSphere(); const m = new T.Mesh(geo, mat); m.receiveShadow = true; g.add(m);
  } return g;
}
// Larger drawings laid flat here and there: craters, pools, flowers, mosaics.
function details(t, arena, size) {
  const [count, r0, r1, alpha, glow] = t.spots, { map, lit } = atlas(size, t.details, arena), rand = seeded(arena * 31), pos = [], nor = [], uv = [], idx = [], n = 5, put = [];
  for (let tries = 0; put.length < count && tries < count * 6; tries++) { const z = rand() * 2 - 1, a = rand() * 6.283, q = Math.sqrt(1 - z * z), p = [q * Math.cos(a), z, q * Math.sin(a)], r = lerp(r0, r1, rand() ** 2); if (put.some(o => dot(o[0], p) > Math.cos((o[1] + r) * 0.94 / R))) continue; put.push([p, r]); }
  put.forEach(([p, r], i) => {
    const u = spin(anyTangent(p), p, rand() * 6.283), v = cross(p, u), k = i % 4, base = pos.length / 3; for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { const X = lerp(-1, 1, x / n), Y = lerp(-1, 1, y / n), c = norm([0, 1, 2].map(j => p[j] + (u[j] * X + v[j] * Y) * r / R)); pos.push(...c.map(q => q * (R + 0.03))); nor.push(...c); uv.push((k % 2 + 0.5 + X * 0.478) / 2, 1 - ((k >> 1) + 0.5 + Y * 0.478) / 2); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = base + y * (n + 1) + x; idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
  });
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setIndex(idx);
  const mat = new T.MeshToonMaterial({ map, gradientMap: ramp, transparent: true, opacity: alpha, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1 }); mat.userData.lit = lit;
  mat.onBeforeCompile = s => { s.uniforms.uLit = { value: lit }; s.uniforms.uTime = time; s.uniforms.uK = { value: glow }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLit; uniform float uTime, uK;')
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
    .replace('#include <emissivemap_fragment>', 'vec2 wob = 0.004 * vec2(sin(uTime * 1.3 + vMapUv.y * 60.0), cos(uTime * 1.1 + vMapUv.x * 60.0)); vec3 lt = texture2D(uLit, vMapUv + wob).rgb; totalEmissiveRadiance += lt * lt * uK * (0.8 + 0.2 * sin(uTime * 1.7 + vMapUv.x * 9.0));')
    .replace('#include <opaque_fragment>', 'outgoingLight *= opacity;\n#include <opaque_fragment>'); };
  const m = new T.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; return m;
}
export function planet(arena, lite) {
  const t = THEMES[arena], g = new T.Group(); if (arena === 1) g.add(circuit(lite)); else { g.add(ball6(terrainMaterial(t, 1024), t.ground.panel ? 2 : 1)); const d = details(t, arena, lite ? 1024 : 2048); d.renderOrder = 0.5; g.add(d); }
  g.add(air(t.air)); return g;
}
export { ball, box, cyl };
