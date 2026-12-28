// Draws a Match with Three.js. Reads game state, never changes it.
import * as T from 'three';
import * as C from './config.js';
import { Snake, along, arc, cross, dot, norm, rnd, spin, tangent, anyTangent, lattice, seeded } from './sim.js';
import { time as uTime, col, partMaterial, Kit, slab, lathe } from './look.js';
import { planet, props, clutter, panorama, place, ball } from './world.js';
import { THEMES } from './themes.js';
import { foodShape } from './food.js';
import { SnakeMesh } from './snakemesh.js';
import { softDot } from './paint.js';
const { R, clamp, lerp } = C, v3 = (a, k = 1) => new T.Vector3(a[0] * k, a[1] * k, a[2] * k);

const PUFFS = 420, FOODS = 900, DROPS = 1600, POWER_SIZE = 1.75;
export const POWER_COLOR = { speed: '#ffd23f', armor: '#52b4ff', magnet: '#ff5a7a' };
const ICON = { speed: [[0.15, 1], [-0.6, -0.1], [-0.05, -0.1], [-0.2, -1], [0.6, 0.2], [0.05, 0.2]], armor: [[-0.7, 0.75], [0, 1], [0.7, 0.75], [0.62, -0.2], [0, -1], [-0.62, -0.2]], magnet: [[-0.8, 0.9], [-0.3, 0.9], [-0.3, -0.1], [0, -0.35], [0.3, -0.1], [0.3, 0.9], [0.8, 0.9], [0.8, -0.3], [0.35, -0.9], [-0.35, -0.9], [-0.8, -0.3]] };
function icon(kind) {
  const outline = pts => { const s = new T.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); return s; }, k = new Kit();
  const solid = (pts, depth, bevel) => { const g = new T.ExtrudeGeometry(outline(pts), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); g.translate(0, 0, -depth / 2); return g; };
  k.add(solid(ICON[kind], 0.26, 0.09), POWER_COLOR[kind], { gloss: 1, glow: 0.35 });
  if (kind === 'magnet') for (const s of [1, -1]) k.add(new T.BoxGeometry(0.62, 0.36, 0.5), '#ffffff', { at: [s * 0.55, 0.8, 0], gloss: 1, glow: 0.3 });
  if (kind === 'armor') k.add(solid(ICON.armor.map(p => p.map(x => x * 0.55)), 0.5, 0.05), '#e6f4ff', { gloss: 1, glow: 0.3 });
  return k.build();
}
const glowMat = (color, fragment, extra = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTime, uC: { value: col(color) }, uA: { value: 1 }, ...extra },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uTime, uA; uniform vec3 uC; void main(){ float a; ' + fragment + ' gl_FragColor = vec4(uC * a * uA, 1.0); }' });

export class View {
  constructor(canvas) {
    const lite = this.lite = Math.min(innerWidth, innerHeight) < 560, sc = this.scene = new T.Scene();
    const gl = this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.setClearColor('#2a1766');
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.cam = new T.PerspectiveCamera(C.FOV, 1, 1, 1400);
    sc.add(this.hemi = new T.HemisphereLight('#dff4ff', '#7a5cd0', 1.55));
    const sun = this.sun = new T.DirectionalLight('#fff0d6', 2.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.1; sc.add(sun, sun.target);
    const inst = (geo, mat, n, shadow) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = !!shadow; m.count = 0; sc.add(m); return m; }, edge = c => new T.MeshBasicMaterial({ color: c, side: T.BackSide });
    // Food: a coloured part, a part with its own colours, a dark shell for the outline, and a soft dark spot on the ground
    // under it all, so it stands out on any planet. Pieces of bitten snakes use the same shapes in that snake's colours.
    const shell = edge('#0b1230'), tinted = partMaterial({ rim: '#ffffff', rimAmount: 0.5 }), plain = partMaterial({ rim: '#ffffff', rimAmount: 0.3 }), empty = new T.BufferGeometry(); empty.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); this.empty = empty;
    const pad = new T.CircleGeometry(1, 20); pad.rotateX(-Math.PI / 2);
    const padMat = this.padMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0.5 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uK; void main(){ float d = length(vUv * 2.0 - 1.0); gl_FragColor = vec4(0.02, 0.03, 0.12, uK * (1.0 - smoothstep(0.35, 1.0, d))); }' });
    const bits = n => ({ max: n, n: 0, tint: inst(empty, tinted, n, true), own: inst(empty, plain, n), edge: inst(empty, shell, n), pad: inst(pad, padMat, n) }); this.food = bits(FOODS); this.drops = bits(DROPS); for (const b of [this.food, this.drops]) { b.tint.setColorAt(0, col('#fff')); b.pad.renderOrder = 1; }
    this.puff = inst(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial(), PUFFS); this.puffs = []; this.puff.setColorAt(0, col('#fff'));
    // Soft lights: one additive sprite per orb, lamp and spark.
    const gn = this.glowN = 1500, gg = new T.BufferGeometry(); for (const [k, s] of [['position', 3], ['color', 3], ['size', 1]]) gg.setAttribute(k, new T.BufferAttribute(new Float32Array(gn * s), s).setUsage(T.DynamicDrawUsage));
    this.glow = new T.Points(gg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { map: { value: softDot() }, uPx: { value: 1 } },
      vertexShader: 'attribute float size; attribute vec3 color; uniform float uPx; varying vec3 vC; void main(){ vC = color; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(400.0, size * uPx / -p.z); }', fragmentShader: 'uniform sampler2D map; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * texture2D(map, gl_PointCoord).a, 1.0); }' }));
    this.glow.frustumCulled = false; this.glow.renderOrder = 3; sc.add(this.glow);
    this.icons = Object.fromEntries(C.POWERS.map(k => [k, icon(k)]));
    // The strip in front of a charging boss: red, with arrows racing along it.
    const N = 24, beam = this.beam = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uTime, uLock: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float uTime, uLock; void main(){ float x = abs(vUv.x * 2.0 - 1.0), a = fract(vUv.y * 9.0 + x * 0.55 - uTime * mix(1.5, 4.0, uLock)), arrow = smoothstep(0.45, 0.5, a) * smoothstep(1.0, 0.95, a), rim = smoothstep(0.86, 0.92, x), fade = 1.0 - smoothstep(0.75, 1.0, vUv.y); gl_FragColor = vec4(mix(vec3(0.95, 0.10, 0.08), vec3(1.0, 0.85, 0.35), arrow * (0.45 + 0.55 * uLock) + rim), (0.42 + 0.38 * max(arrow, rim)) * fade); }' }));
    beam.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array((N + 1) * 6), 3)); const uv = [], bi = []; for (let i = 0; i <= N; i++) uv.push(0, i / N, 1, i / N); for (let i = 0; i < N; i++) bi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); beam.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); beam.geometry.setIndex(bi); beam.frustumCulled = false; beam.visible = false; beam.renderOrder = 2; sc.add(beam);
    // Expanding rings: magnet pull, kills, landings.
    const flat = new T.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2); this.flat = flat;
    this.pull = new T.Mesh(flat, glowMat(POWER_COLOR.magnet, 'float d = length(vUv * 2.0 - 1.0), w = fract(d * 3.0 + uTime * 1.1); a = smoothstep(1.0, 0.8, d) * smoothstep(0.1, 0.35, d) * smoothstep(0.75, 1.0, w) * 0.42;')); this.pull.renderOrder = 2; sc.add(this.pull);
    this.rings = Array.from({ length: 10 }, () => { const m = new T.Mesh(flat, glowMat('#ffffff', 'float d = length(vUv * 2.0 - 1.0); a = smoothstep(1.0, 0.9, d) * smoothstep(0.55, 0.9, d);')); m.visible = false; m.renderOrder = 2; m.userData.t = 9; sc.add(m); return m; });
    this.halo = new T.Mesh(flat, glowMat('#ffffff', 'float d = length(vUv * 2.0 - 1.0); a = (1.0 - smoothstep(0.0, 1.0, d)) * 0.34;')); this.halo.renderOrder = 2; sc.add(this.halo);
    this.meshes = new Map(); this.props = []; this.turning = []; this.arena = 0; this.foodLook = 'bugs'; this.powerMesh = []; this.shake = 0; this.slow = 0; this.frames = 0; this.pan = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  resize(w, h) { this.w = w; this.h = h; this.aspect = w / h; this.gl.setPixelRatio(this.ratio); this.gl.setSize(w, h, false); this.cam.aspect = this.aspect; this.cam.updateProjectionMatrix(); this.glow.material.uniforms.uPx.value = h * this.ratio / (2 * Math.tan(C.FOV * Math.PI / 360)); }
  // Slide the picture so the snake stays in the middle of whatever a side panel leaves uncovered (pixels).
  shift(x, y) { if (x || y) this.cam.setViewOffset(this.w, this.h, x, y, this.w, this.h); else this.cam.clearViewOffset(); }
  // Swap the planet, sky, light and food for another world's, and free the old one. The same world with other obstacles keeps its planet.
  // keepOff: more places small ground clutter should stay clear of (the Run's track).
  setWorld(arena, terrain, keepOff = []) {
    if (this.arena === arena && this.land === terrain) { this.near.mend(); return; } const t = THEMES[arena], same = this.arena === arena; this.land = terrain;
    const free = old => { if (!old) return; this.scene.remove(old); const seen = new Set(), drop = x => { if (x && !seen.has(x)) { seen.add(x); x.dispose?.(); } }; old.traverse(o => { drop(o.geometry); if (o.material) { drop(o.material.map); drop(o.material.userData?.lit); drop(o.material); } if (o.isInstancedMesh) o.dispose(); }); };
    free(this.scape); const w = this.near = props(arena, terrain), g = this.scape = new T.Group(); this.props = w.meshes; this.turning = w.turning; g.add(...w.meshes, w.ground, clutter(arena, [...terrain, ...keepOff], this.lite ? 0.5 : 1)); this.scene.add(g); if (same) return;
    free(this.world); this.arena = arena; const far = this.world = new T.Group(); far.add(planet(arena, this.lite), panorama(arena, this.lite)); this.scene.add(far);
    const [sky, earth, k, sun, ks] = t.light; this.hemi.color.set(sky); this.hemi.groundColor.set(earth); this.hemi.intensity = k; this.sun.color.set(sun); this.sun.intensity = ks; this.gl.setClearColor(this.clear = t.clear); this.landing = t.air;
    this.palette = t.food.colors.map(col); this.setFood();
    const rand = seeded(77 + arena); this.motes = null; if (t.motes) { const [c, n, size, rise, high] = t.motes; this.motes = { c: col(c), size, rise, high, at: lattice(Math.round(n * (this.lite ? 0.6 : 1) * 2.4)).map(p => [norm(p.map(x => x + (rand() - 0.5) * 0.25)), rand() * 100, 0.6 + rand() * 0.8]) }; }
  }
  // A snake flattened an obstacle: hide it.
  smash(o) { const i = this.land.indexOf(o); if (i >= 0) this.near.clear(i); }
  setFood(look = this.foodLook) { this.foodLook = look; const [a, b, c] = foodShape(look); for (const f of [this.food, this.drops]) { f.tint.geometry = a; f.own.geometry = b || this.empty; f.edge.geometry = c; f.own.visible = !!b; } }
  setMatch(m) {
    for (const x of this.meshes.values()) { this.scene.remove(x.group); x.dispose(); } this.meshes.clear(); this.puffs.length = 0; for (const r of this.rings) r.visible = false;
    this.setWorld(m.arena, m.land);
    this.powerMesh.forEach(p => this.scene.remove(p));
    // Each power-up is a beacon: a big turning icon, rings pulsing out over the ground, and a shaft of light up into space.
    const stand = this.stand ||= new Kit().add(lathe([[0, 0], [1.5, 0], [1.5, 0.16], [1.25, 0.3], [0, 0.3]].reverse()), '#2a3346', { gloss: 0.8 }).add(new T.TorusGeometry(1.36, 0.12, 8, 32), '#ffffff', { at: [0, 0.26, 0], rot: [Math.PI / 2, 0, 0], glow: 1 }).build(), shaft = this.column ||= new T.CylinderGeometry(2.6, 0.95, 1, 28, 12, true);
    this.beacon = () => {
      const g = new T.Group(), glass = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }, u = { uTime, uC: { value: col('#ffffff') }, uCam: { value: 40 }, uOff: { value: rnd(9) } };
      const ic = new T.Mesh(this.icons.speed, partMaterial({ rim: '#ffffff', rimAmount: 0.7 })), base = new T.Mesh(stand, partMaterial());
      // The light tints what's behind it instead of only brightening, so it also shows on snow and marble. It fades close to the camera.
      const light = new T.Mesh(shaft, new T.ShaderMaterial({ ...glass, uniforms: u, vertexShader: 'varying vec2 vUv; varying float vD; varying vec3 vN, vV; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
        fragmentShader: 'varying vec2 vUv; varying float vD; varying vec3 vN, vV; uniform float uTime, uCam, uOff; uniform vec3 uC; void main(){ float h = vUv.y, near = smoothstep(uCam * 0.34, uCam * 0.72, vD), core = 0.35 + 0.65 * abs(dot(normalize(vN), normalize(vV))), b = fract(h * 5.0 - uTime * 0.9 + uOff), up = smoothstep(0.35, 0.7, b) * smoothstep(1.0, 0.7, b) * pow(1.0 - h, 2.0), a = near * core * (pow(1.0 - h, 1.7) * (0.62 + 0.16 * sin(uTime * 7.0 + uOff)) + up * 0.32); gl_FragColor = vec4(mix(uC, vec3(1.0), 0.22 + 0.4 * up) * a, a * 0.5); }' }));
      const waves = new T.Mesh(this.flat, new T.ShaderMaterial({ ...glass, uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vUv; uniform float uTime, uOff; uniform vec3 uC; void main(){ float d = length(vUv * 2.0 - 1.0), t = fract(uTime * 0.8 + uOff), w = smoothstep(0.10, 0.0, abs(d - t)) * (1.0 - t), w2 = fract(t + 0.5), v = smoothstep(0.10, 0.0, abs(d - w2)) * (1.0 - w2), a = (w + v) * 0.95 + smoothstep(0.62, 0.0, d) * (0.42 + 0.14 * sin(uTime * 7.0 + uOff)); a *= smoothstep(1.0, 0.92, d); gl_FragColor = vec4(uC * a, a * 0.45); }' }));
      waves.scale.setScalar(4.6); waves.position.y = 0.14; waves.renderOrder = 1; light.renderOrder = 4; light.frustumCulled = false; ic.castShadow = base.receiveShadow = true; ic.scale.setScalar(1.3); g.userData.u = u; g.add(ic, base, light, waves); this.scene.add(g); return g;
    };
    this.powerMesh = m.powers.map(this.beacon);
    this.camP = [...m.player.p]; this.camUp = [...m.player.up]; this.level = m.player.level; this.zoom = 1; this.pan = 0;
  }
  // --- Effects ---
  burst(p, alt, colors, n, speed) { for (let i = 0; i < n && this.puffs.length < 400; i++) this.puffs.push({ p: v3(p, R + alt + 0.8), v: v3(spin(anyTangent(p), p, rnd(6.283)), rnd(0.3, 1) * speed).add(v3(p, rnd(0.4, 1.1) * speed)), n: v3(p), t: 0, life: rnd(0.35, 0.8), c: col(colors[i % colors.length]), s: rnd(0.14, 0.36) * (1 + speed / 20), glow: i % 2 === 0 }); }
  spark(p, alt, color) { if (this.puffs.length < 400) this.puffs.push({ p: v3(p, R + alt), v: v3(spin(anyTangent(p), p, rnd(6.283)), rnd(1.5)).add(v3(p, rnd(1, 3))), n: v3(p), t: 0, life: 0.45, c: col(color), s: 0.16, glow: true }); }
  ring(p, size, color, alt = 0.3, life = 0.5) { const m = this.rings.reduce((a, b) => a.userData.t / a.userData.life > b.userData.t / b.userData.life ? a : b); place(m, p, anyTangent(p), alt); m.userData = { t: 0, life, size }; m.material.uniforms.uC.value.set(color); m.visible = true; }
  update(m, dt, time, focus = m.player) {
    this.adapt(dt); uTime.value = time;
    // Camera: directly follows the focus snake, sharing its transported "up" so controls never flip.
    const f = 1 - Math.exp(-16 * dt), s = focus, me = m.player; let to = s.p;
    if (this.pan > 0 && m.boss) { const a = arc(me.p, m.boss.p); to = along(me.p, tangent(m.boss.p, me.p), a * this.pan); }          // showdown intro: look over at the boss
    this.camP = norm([0, 1, 2].map(k => lerp(this.camP[k], to[k], f))); this.camUp = tangent([0, 1, 2].map(k => lerp(this.camUp[k], s.up[k], f)), this.camP);
    this.level = lerp(this.level, s.level, 1 - Math.exp(-2.5 * dt));
    const d = C.cameraDistance(this.level, this.aspect) * this.zoom, cam = this.cam, P = this.camP, U = this.camUp, ct = Math.cos(C.TILT) * d, st = Math.sin(C.TILT) * d;
    cam.position.set(...[0, 1, 2].map(k => P[k] * (R + ct) - U[k] * st)); cam.up.set(...U); cam.lookAt(P[0] * R, P[1] * R, P[2] * R);
    if (this.shake > 0 && this.calm) this.shake = 0; if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.2); const a = this.shake * this.shake * d * 0.02 * C.TUNE.shake; cam.position.add(v3([rnd(-a, a), rnd(-a, a), rnd(-a, a)])); }
    const ex = C.viewExtents(Math.round(this.level), this.aspect), reach = this.zoom > 1.05 ? 130 : Math.hypot(Math.max(ex.up, ex.down), ex.side) + 6, cosR = Math.cos(Math.min(reach + 9, 188) / R), right = cross(U, P);
    const sp = Math.min(reach, 62), sun = this.sun; sun.target.position.set(...P.map(x => x * R)); sun.position.set(...[0, 1, 2].map(k => P[k] * (R + 70) + U[k] * 34 - right[k] * 40)); const sh = sun.shadow.camera; if (Math.abs(sh.right - sp) > 2) { sh.left = sh.bottom = -sp; sh.right = sh.top = sp; sh.near = 5; sh.far = 170; sh.updateProjectionMatrix(); }
    for (const g of this.props) g.visible = !g.userData.gone && dot(g.userData.c, P) > cosR;
    for (const x of this.turning) if (x.parent.visible) x.rotation[x.userData.axis] += x.userData.speed * dt;
    // Snakes
    for (const sn of m.snakes) if (!this.meshes.has(sn)) { const x = new SnakeMesh(sn); this.meshes.set(sn, x); this.scene.add(x.group); }
    for (const [sn, x] of this.meshes) { if (!sn.alive && !sn.player) { this.scene.remove(x.group); x.dispose(); this.meshes.delete(sn); } else x.update(dt, time, P, reach, m.result ? null : me); }
    this.halo.visible = me.alive; if (me.alive) { place(this.halo, me.p, me.h, me.alt + 0.12); this.halo.scale.setScalar(me.r * 5 + 1); }
    // Food and coins, each orb with a soft light under it
    const G = this.glow.geometry.attributes, GP = G.position.array, GC = G.color.array, GS = G.size.array; let ng = 0;
    const shine = (x, y, z, c, size, a) => { if (ng >= this.glowN) return; GP[ng * 3] = x; GP[ng * 3 + 1] = y; GP[ng * 3 + 2] = z; GC[ng * 3] = c.r * a; GC[ng * 3 + 1] = c.g * a; GC[ng * 3 + 2] = c.b * a; GS[ng++] = size; };
    const q = new T.Quaternion(), pos = new T.Vector3(), sc = new T.Vector3(), mt = new T.Matrix4(), Y = new T.Vector3(0, 1, 0), turn = new T.Quaternion(), q2 = new T.Quaternion();
    const far = clamp(d / 40, 1, 3.4), grow = far ** 0.3, bigger = far ** 0.45; this.food.n = this.drops.n = 0;   // things on the ground grow a little as the camera pulls back, so they stay easy to see
    for (const it of m.items) {
      if (dot(it.p, P) < cosR) continue; const age = m.clock - it.born, pop = clamp(age * 6, 0.01, 1), n = v3(it.p), drop = it.type === 'drop', b = drop ? this.drops : this.food; if (b.n >= b.max) continue;
      let c, k, h; if (drop) { const cs = this.meats(it.skin), left = C.TUNE.dropLife - age; c = cs[it.seed % cs.length]; k = 0.72 * pop * (left < 4 && Math.sin(time * 18) > 0.2 ? 0.55 : 1); const fly = clamp(age * 2.6, 0, 1); if (it.from && fly < 1) n.lerp(v3(it.from), (1 - fly) ** 2).normalize(); h = it.alt + Math.sin(fly * Math.PI) * 2.2; }
      else { c = this.palette[it.hue]; k = (0.50 + (it.seed % 100 / 100) ** 1.6 * 0.24) * pop; h = 0; }
      k *= C.TUNE.foodSize * grow * (1 + 0.06 * Math.sin(time * 4 + it.seed)); q.setFromUnitVectors(Y, n); const i = b.n++;
      b.pad.setMatrixAt(i, mt.compose(pos.copy(n).multiplyScalar(R + 0.09 + (h > 0.2 ? h - 0.05 : 0)), q, sc.setScalar(k * 2.1)));
      q2.copy(q).multiply(turn.setFromAxisAngle(Y, it.seed * 1.7 + Math.sin(time * 1.6 + it.seed) * 0.5)); pos.copy(n).multiplyScalar(R + 0.3 + h + k * 0.8 + Math.sin(time * 3 + it.seed) * 0.12); mt.compose(pos, q2, sc.setScalar(k));
      b.tint.setMatrixAt(i, mt); b.tint.setColorAt(i, c); b.own.setMatrixAt(i, mt); b.edge.setMatrixAt(i, mt.compose(pos, q2, sc.setScalar(k * 1.2))); if (!drop || i % 2) shine(pos.x, pos.y, pos.z, c, (drop ? 3.4 : 4) * pop * grow, 0.42);
    }
    for (const b of [this.food, this.drops]) { for (const x of [b.tint, b.own, b.edge, b.pad]) { x.count = b.n; x.instanceMatrix.needsUpdate = true; } b.tint.instanceColor.needsUpdate = true; }
    // Snow, embers, spores, fireflies: small lights that stay with the world, not the camera
    if (this.motes) { const o = this.motes; for (const [p, s0, w] of o.at) { if (dot(p, P) < cosR) continue; const y = (((s0 + time * o.rise * w) % o.high) + o.high) % o.high, a = Math.min(1, y * 1.2, (o.high - y) * 1.2) * (0.6 + 0.4 * Math.sin(time * 2.2 + s0)), h = R + 0.4 + y; shine(p[0] * h + Math.sin(time * 0.7 + s0) * 0.7, p[1] * h + Math.cos(time * 0.6 + s0 * 2) * 0.7, p[2] * h + Math.sin(time * 0.5 + s0 * 3) * 0.7, o.c, o.size * w * 0.8, a * 0.5); } }
    // Power-ups. Their light reaches past the horizon, so the group stays on even when its foot is out of sight.
    const turnP = new T.Quaternion(); while (this.powerMesh.length < m.powers.length) this.powerMesh.push(this.beacon()); m.powers.forEach((w, i) => { const g = this.powerMesh[i]; g.visible = w.on; if (!w.on) return; const [ic, base, light, waves] = g.children, c = POWER_COLOR[w.type], close = dot(w.p, P) > cosR; ic.visible = base.visible = waves.visible = close; if (g.userData.t !== w.type) { g.userData.t = w.type; ic.geometry = this.icons[w.type]; g.userData.u.uC.value.set(c); base.material.color.set(c).lerp(col('#ffffff'), 0.15); }
      const beat = 1 + 0.09 * Math.sin(time * 5 + i); g.userData.u.uCam.value = d; place(g, w.p, tangent(right, w.p)); ic.quaternion.copy(g.quaternion).invert().multiply(cam.quaternion).multiply(turnP.setFromAxisAngle(Y, Math.sin(time * 1.8 + i) * 0.5));   // always faces you, rocking a little
      ic.position.y = 2.1 + Math.sin(time * 2.6 + i) * 0.2; ic.scale.setScalar(1.3 * beat); const k = POWER_SIZE * C.TUNE.beacon * bigger * clamp((m.clock - w.born) * 4, 0.01, 1); g.scale.setScalar(k); light.scale.set(1, 58 / k, 1); light.position.y = 29 / k + 0.3;
      if (close) { const tint = g.userData.u.uC.value, y = R + 2.2 * k; shine(w.p[0] * y, w.p[1] * y, w.p[2] * y, tint, 11 * k * beat, 0.5); } });
    // Sparks behind anyone boosting and glitter behind a player with the stardust perk, then all loose particles
    if (this.trail && me.alive && this.shown === 'play' && rnd() < dt * 26) { const at = me.at(rnd(me.len * 0.6, me.len)); this.spark(norm(along([at[0], at[1], at[2]], spin(anyTangent(at), at, rnd(6.283)), me.r * 0.7)), at[3] + me.r, ['#fff3b0', '#ffc8f0', '#b8ecff', '#ffffff'][rnd(4) | 0]); }
    for (const sn of m.snakes) if (sn.alive && (sn.power.speed > 0 || (sn.boss && sn.brain.state === 'charge')) && dot(sn.p, P) > cosR && rnd() < dt * 40) { const at = sn.at(rnd(sn.r * 2, sn.len)); this.spark(norm(along([at[0], at[1], at[2]], spin(anyTangent(at), at, rnd(6.283)), sn.r * 0.8)), at[3] + sn.r, sn.boss ? '#ff6a3a' : '#ffe27a'); }
    let np = 0; this.puffs = this.puffs.filter(p => (p.t += dt) < p.life); for (const p of this.puffs) { p.v.addScaledVector(p.n, -22 * dt); p.p.addScaledVector(p.v, dt); const k = 1 - p.t / p.life; mt.compose(p.p, q.identity(), sc.setScalar(p.s * k)); this.puff.setMatrixAt(np, mt); this.puff.setColorAt(np++, p.c); if (p.glow) shine(p.p.x, p.p.y, p.p.z, p.c, p.s * 9 * k, 0.5); } this.puff.count = np; this.puff.instanceMatrix.needsUpdate = true; this.puff.instanceColor.needsUpdate = true;
    this.glow.geometry.setDrawRange(0, ng); for (const k in G) G[k].needsUpdate = true;
    for (const r of this.rings) if (r.visible) { const u = r.userData, k = (u.t += dt) / u.life; if (k >= 1) { r.visible = false; continue; } r.scale.setScalar(u.size * (1 - (1 - k) ** 3)); r.material.uniforms.uA.value = 1 - k; }
    this.pull.visible = me.alive && me.power.magnet > 0; if (this.pull.visible) { place(this.pull, me.p, me.h, me.alt + 0.35); this.pull.scale.setScalar(C.TUNE.magnet + me.r); }
    // Where the boss is about to charge
    const b = m.boss, wind = b && b.alive && b.brain.state === 'windup'; this.beam.visible = !!wind; if (wind) { this.beam.material.uniforms.uLock.value = b.turnMul === 0 ? 1 : 0; const a = this.beam.geometry.attributes.position, side = cross(b.p, b.h), n = a.count / 2; for (let i = 0; i < n; i++) { const c0 = along(b.p, b.h, b.r + i * 1.15), w = b.r * 1.05; for (const j of [0, 1]) { const x = norm(along(c0, side, j ? w : -w)); a.setXYZ(i * 2 + j, ...x.map(v => v * (R + 0.22))); } } a.needsUpdate = true; }
    this.gl.render(this.scene, cam);
  }
  // The colours a snake breaks into: its own, brightened where they'd be too dark to spot.
  meats(skin) { const m = this.meatCache ||= new Map(); if (!m.has(skin.id)) { const cs = [...new Set(skin.colors)].map(c => { const k = col(c), hsl = k.getHSL({}); return k.setHSL(hsl.h, Math.min(1, hsl.s * 1.15), clamp(hsl.l, 0.55, 0.86)); }); m.set(skin.id, cs); } return m.get(skin.id); }
  // A 3D portrait of a skin for the shop, drawn in a corner of the game canvas and copied out in the same frame.
  portrait(skin) {
    const cache = this.portraits ||= new Map(); if (cache.has(skin.id)) return cache.get(skin.id);
    const st = this.studio ||= (() => { const s = new T.Scene(), sun = new T.DirectionalLight('#fff0d6', 2.5); sun.position.set(-3, 6, 2); s.add(new T.HemisphereLight('#ffffff', '#b9c8f0', 1.7), sun); return { s, cam: new T.PerspectiveCamera(24, 2, 0.1, 100) }; })();
    const sn = new Snake({ name: '', skin, level: 9, brain: null }, [0, 1, 0], [1, 0, 0]);
    for (let i = 0; i < 90; i++) { const a = Math.sin(i / 90 * 7.6 - 0.35) * 1.05; sn.h = tangent([Math.cos(a), 0, Math.sin(a)], sn.p); sn.p = norm(along(sn.p, sn.h, 0.125)); sn.acc += 0.125; if (sn.acc >= 0.5) { sn.acc -= 0.5; sn.deposit(sn.p, 0); } }
    sn.id = 1; const x = new SnakeMesh(sn); x.update(1, 0.4, sn.p, 50, null); st.s.add(x.group);
    const mid = v3(norm([0, 0.25, 0.5, 0.75, 1].reduce((a, f) => a.map((v, k) => v + sn.at(sn.len * f)[k]), [0, 0, 0])), R + 0.75).add(new T.Vector3(0.35, 0, -0.1)); st.cam.position.copy(mid).add(new T.Vector3(0.6, 11.6, 6)); st.cam.up.set(0, 1, 0); st.cam.lookAt(mid);
    const c = this.shoot(st); st.s.remove(x.group); x.dispose(); cache.set(skin.id, c); return c;
  }
  // Three pieces of a kind of food, for the shop
  foodPortrait(look) {
    const cache = this.foodPics ||= new Map(); if (cache.has(look)) return cache.get(look); this.portrait(C.SKINS[0]); const st = this.studio, g = new T.Group(), [a, b, e] = foodShape(look), own = partMaterial({ rim: '#ffffff', rimAmount: 0.3 }), dark = new T.MeshBasicMaterial({ color: '#0b1230', side: T.BackSide });
    [['#ff5a6a', -2.5, 0.2, 0.5], ['#ffd23a', 0, 0, 0], ['#5ab8ff', 2.5, 0.2, -0.5]].forEach(([color, x, z, r]) => { const tint = partMaterial({ rim: '#ffffff', rimAmount: 0.5 }); tint.color.set(color); for (const [geo, mat, k] of [[a, tint, 1], [b, own, 1], [e, dark, 1.14]]) if (geo) { const m = new T.Mesh(geo, mat); m.position.set(x, 0, z); m.rotation.y = r; m.scale.setScalar(k); g.add(m); } });
    st.s.add(g); st.cam.position.set(0, 13, 8.5); st.cam.up.set(0, 1, 0); st.cam.lookAt(0, 0, 0); const c = this.shoot(st); st.s.remove(g); g.traverse(o => o.material?.dispose()); cache.set(look, c); return c;
  }
  shoot(st) {
    const w = Math.min(420, this.w), h = w / 2, gl = this.gl, c = document.createElement('canvas'), k = this.ratio; c.width = w * k; c.height = h * k;
    gl.setClearColor('#d3efee'); gl.setScissorTest(true); gl.setScissor(0, 0, w, h); gl.setViewport(0, 0, w, h); gl.clear(); gl.render(st.s, st.cam);
    c.getContext('2d').drawImage(gl.domElement, 0, gl.domElement.height - h * k, w * k, h * k, 0, 0, c.width, c.height);
    gl.setScissorTest(false); gl.setViewport(0, 0, this.w, this.h); gl.setClearColor(this.clear); return c;
  }
  adapt(dt) {                                              // slow device: drop resolution, then shadows
    if (dt > 0.25) return; this.slow = lerp(this.slow || dt, dt, 0.03); if (++this.frames < 90 || this.slow < 1 / 42) return;
    this.frames = 0; if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.35); this.resize(this.w, this.h); } else if (this.gl.shadowMap.enabled) { this.gl.shadowMap.enabled = false; this.sun.castShadow = false; }
  }
  // World point → screen pixels, or null when it's behind the horizon.
  project(p, h) { const w = v3(p, R + h), to = this.cam.position.clone().sub(w); if (to.dot(v3(p)) < 0) return null; w.project(this.cam); return [(w.x + 1) / 2 * this.w, (1 - w.y) / 2 * this.h]; }
}
