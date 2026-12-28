// The shared cartoon look: soft two-tone shading, a satin highlight and a rim glow, plus a small kit
// for building props out of coloured parts that end up as one mesh.
import * as T from 'three';

export const time = { value: 0 };                          // seconds, shared by every animated material
export const col = c => new T.Color(c);

const grad = new Uint8Array(64 * 4);
for (let i = 0; i < 64; i++) { const x = i / 63, s = Math.min(1, Math.max(0, (x - 0.38) / 0.3)), v = 118 + 122 * s * s * (3 - 2 * s) + 15 * x; grad.set([v, v, v, 255], i * 4); }
export const ramp = new T.DataTexture(grad, 64, 1); ramp.minFilter = ramp.magFilter = T.LinearFilter; ramp.needsUpdate = true;

// Snippet that adds the highlight and rim. Expects `gloss` and `rimC` to exist in the fragment shader.
export const FINISH = `
  { vec3 V = normalize(vViewPosition); float fr = pow(1.0 - saturate(dot(normal, V)), 2.6);
    #if NUM_DIR_LIGHTS > 0
    float sp = pow(saturate(dot(normal, normalize(directionalLights[0].direction + V))), mix(10.0, 70.0, gloss));
    outgoingLight += vec3(1.0, 0.97, 0.9) * smoothstep(0.2, 0.75, sp) * gloss * 0.5;
    #endif
    outgoingLight += rimC * fr; }
  #include <opaque_fragment>`;

// Material for props and heads. Per-vertex colour, plus fx = (glow, gloss). A glow above 1 is a travelling light.
export function partMaterial({ rim = '#7fe9ff', rimAmount = 0.35, ...o } = {}) {
  const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...o });
  m.userData.u = { uTime: time, uRim: { value: col(rim).multiplyScalar(rimAmount) }, uFlash: { value: new T.Color(0, 0, 0) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fx; varying vec2 vFx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = fx;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFx; uniform float uTime; uniform vec3 uRim, uFlash;')
      .replace('#include <emissivemap_fragment>', `float gloss = vFx.y; vec3 rimC = uRim;
        float glow = vFx.x > 1.0 ? 0.25 + 0.95 * smoothstep(0.55, 1.0, 1.0 - fract(vFx.x - uTime * 0.7)) : vFx.x;
        totalEmissiveRadiance += diffuseColor.rgb * glow + uFlash;`).replace('#include <opaque_fragment>', FINISH);
  };
  m.customProgramCacheKey = () => 'part';
  return m;
}

// --- Kit -----------------------------------------------------------------------------------
const M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), N = new T.Matrix3(), v = new T.Vector3();
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fx = []; this.spin = []; }   // spin: parts that turn, [shape, colour, place, speed]
  mark() { return this.pos.length / 3; }
  raise(from, dy) { for (let i = from; i < this.pos.length / 3; i++) this.pos[i * 3 + 1] += dy; }
  // shade: darken towards the ground, so parts look seated. paint: (x, y, z) => colour, in part space.
  add(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], size = 1, glow = 0, gloss = 0.3, shade = 0, paint = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, base = col(color);
    M.compose(P.set(...at), Q.setFromEuler(E.set(rot[0], rot[1], rot[2], rot[3] || 'XYZ')), typeof size === 'number' ? S.setScalar(size) : S.set(...size)); N.getNormalMatrix(M);
    for (let i = 0; i < p.count; i++) {
      const c = paint ? paint(p.getX(i), p.getY(i), p.getZ(i)) || base : base;
      v.fromBufferAttribute(p, i).applyMatrix4(M); this.pos.push(v.x, v.y, v.z);
      const k = shade ? 1 - shade * (1 - Math.min(1, Math.max(0, v.y / 1.6))) : 1; this.col.push(c.r * k, c.g * k, c.b * k);
      v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.nor.push(v.x, v.y, v.z);
      this.fx.push(typeof glow === 'function' ? glow(p.getX(i), p.getY(i), p.getZ(i)) : glow, gloss);
    }
    return this;
  }
  build() {
    const g = new T.BufferGeometry();
    for (const [k, a, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['fx', this.fx, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
    g.computeBoundingSphere(); return g;
  }
}
// A box with rounded corners and a soft bevel, standing on y = 0.
export function slab(w, h, d, r = 0.2, b = 0.08, curve = 4, bevel = 2) {
  const x = w / 2 - b, z = d / 2 - b, q = Math.min(r, x, z), s = new T.Shape();
  s.moveTo(-x + q, -z); s.lineTo(x - q, -z); s.quadraticCurveTo(x, -z, x, -z + q); s.lineTo(x, z - q); s.quadraticCurveTo(x, z, x - q, z);
  s.lineTo(-x + q, z); s.quadraticCurveTo(-x, z, -x, z - q); s.lineTo(-x, -z + q); s.quadraticCurveTo(-x, -z, -x + q, -z);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: bevel, curveSegments: curve });
  g.translate(0, 0, b); g.rotateX(-Math.PI / 2); return g;
}
export const lathe = (pts, n = 28) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);
