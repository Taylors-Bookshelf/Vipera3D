// Eight looks for the food. Each has a part that takes the item's colour, an optional part with colours of its own,
// and a dark shell behind it for the outline. All are about one unit across and readable from above.
import * as T from 'three';
import { Kit } from './look.js';
import { ball, box, flat, lathe, slab } from './shapes.js';
const orb = new T.IcosahedronGeometry(1, 3);
const star = (n, a, b, d, bevel) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, t = i * Math.PI / n; s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r); } s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel * 1.6, bevelSegments: 3 }); g.translate(0, 0, -d / 2); g.rotateX(-Math.PI / 2); return g; };
const pt = (r, a, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
const make = {
  // Plain glossy balls.
  orbs: () => [new Kit().add(orb, '#ffffff', { gloss: 1, glow: 0.32 }), null, new Kit().add(orb, '#fff')],
  // A cut gem with a bright table on top.
  gems: () => { const g = flat(lathe([[0, -0.95], [1.05, 0.08], [1.05, 0.2], [0.62, 0.62], [0, 0.62]], 8)); let j = 0; const k = [1, 0.8, 0.92, 0.72, 1, 0.84, 0.95, 0.76];
    return [new Kit().add(g, '#ffffff', { gloss: 1, glow: 0.36, paint: (x, y) => { const f = k[Math.floor(j++ / 6) % 8]; return new T.Color(f, f, f); } }), new Kit().add(flat(new T.CylinderGeometry(0.5, 0.58, 0.06, 8)), '#ffffff', { at: [0, 0.63, 0], rot: [0, 0.39, 0], glow: 0.55, gloss: 1 }), new Kit().add(g, '#fff')]; },
  // A speckled egg, lying back.
  eggs: () => { const g = lathe([0, 0.16, 0.34, 0.52, 0.72, 0.86, 0.95, 1].map((_, i, a) => { const t = i / (a.length - 1) * Math.PI; return [Math.sin(t) * (0.88 + 0.12 * Math.cos(t)), -Math.cos(t) * 1.16]; }), 20), at = { rot: [0.95, 0, 0.25] }, dark = new Kit(), m = new T.Matrix4().makeRotationFromEuler(new T.Euler(0.95, 0, 0.25));
    for (let i = 0; i < 13; i++) { const y = 1 - 2 * (i + 0.5) / 13, r = Math.sqrt(1 - y * y), a = i * 2.4, p = new T.Vector3(Math.cos(a) * r * 0.89, y * 1.14, Math.sin(a) * r * 0.89).applyMatrix4(m), s = 0.12 + (i * 7 % 5) * 0.022; dark.add(ball, '#5a2f3c', { at: [p.x, p.y, p.z], size: s, gloss: 0.3 }); }
    return [new Kit().add(g, '#ffffff', { ...at, gloss: 1, glow: 0.34 }), dark, new Kit().add(g, '#fff', at)]; },
  // A plump berry made of beads, with a leafy crown.
  berries: () => { const k = new Kit(), e = new Kit(), l = new Kit(), pts = [[0, 0.62, 0]]; for (let i = 0; i < 6; i++) pts.push(pt(0.56, i * 1.047, 0.34)); for (let i = 0; i < 7; i++) pts.push(pt(0.74, i * 0.898 + 0.4, -0.16)); for (let i = 0; i < 4; i++) pts.push(pt(0.4, i * 1.571, -0.6)); for (const at of pts) { k.add(new T.IcosahedronGeometry(1, 2), '#ffffff', { at, size: 0.42, gloss: 1, glow: 0.3 }); } e.add(orb, '#fff', { size: 1.08 });
    for (let i = 0; i < 5; i++) l.add(ball, '#3fae4a', { at: pt(0.3, i * 1.257, 0.98), size: [0.34, 0.08, 0.15], rot: [0, -i * 1.257, -0.2], gloss: 0.4, glow: 0.2 }); l.add(box, '#2f7a3a', { at: [0, 1.12, 0], size: [0.12, 0.34, 0.12] }); return [k, l, e]; },
  // A beetle with a split shell, eyes and little legs.
  bugs: () => { const b = new Kit(), k = new Kit(), e = new Kit(); b.add(ball, '#ffffff', { size: [0.9, 0.66, 1.02], gloss: 1, glow: 0.32 }); k.add(ball, '#2a1d3c', { at: [0, 0, 0.86], size: [0.56, 0.44, 0.42], gloss: 0.8 }); k.add(box, '#2a1d3c', { at: [0, 0.62, -0.12], size: [0.09, 0.14, 1.5] }); for (const s of [1, -1]) { k.add(ball, '#ffffff', { at: [s * 0.28, 0.3, 1.06], size: 0.19, glow: 0.4 }); k.add(ball, '#120a20', { at: [s * 0.29, 0.42, 1.14], size: 0.1 }); for (const [z, r] of [[-0.35, 0.42], [0.15, 0.36]]) k.add(ball, '#2a1d3c', { at: [s * 0.46, 0.5, z], size: [r * 0.5, 0.1, r * 0.5], rot: [0, 0, -s * 0.5] }); for (const z of [-0.5, 0.05, 0.55]) k.add(box, '#2a1d3c', { at: [s * 0.98, -0.3, z], size: [0.42, 0.1, 0.12], rot: [0, z * s * 0.6, -s * 0.5] }); } e.add(ball, '#fff', { size: [0.92, 0.68, 1.1], at: [0, 0, 0.08] }); return [b, k, e]; },
  // A chunky star lying face up.
  stars: () => { const g = star(5, 1.05, 0.56, 0.3, 0.16), tip = { rot: [0.25, 0, 0] }; return [new Kit().add(g, '#ffffff', { ...tip, gloss: 1, glow: 0.36 }), new Kit().add(star(5, 0.5, 0.26, 0.1, 0.05), '#ffffff', { at: [0, 0.4, 0.1], ...tip, glow: 0.45, gloss: 1 }), new Kit().add(g, '#fff', tip)]; },
  // A wrapped sweet with white stripes.
  candies: () => { const b = new Kit(), w = new Kit(), e = new Kit(); b.add(ball, '#ffffff', { size: [0.78, 0.7, 0.78], gloss: 1, glow: 0.32 }); for (const s of [1, -1]) { b.add(new T.ConeGeometry(0.56, 0.62, 10), '#ffffff', { at: [s * 1.02, 0, 0], rot: [0, 0, s * Math.PI / 2], size: [1, 1, 1], gloss: 0.9, glow: 0.3 }); e.add(new T.ConeGeometry(0.62, 0.66, 10), '#fff', { at: [s * 1.0, 0, 0], rot: [0, 0, s * Math.PI / 2] }); } for (const x of [-0.34, 0, 0.34]) w.add(new T.TorusGeometry(Math.sqrt(1 - (x / 0.78) ** 2) * 0.76, 0.075, 6, 22), '#ffffff', { at: [x, 0, 0], rot: [0, Math.PI / 2, 0], glow: 0.4 }); e.add(ball, '#fff', { size: [0.82, 0.74, 0.82] }); return [b, w, e]; },
  // A crackling energy cell: a bright capsule held in two dark caps.
  sparks: () => { const b = new Kit(), c = new Kit(), e = new Kit(), rot = [Math.PI / 2, 0, 0], y = 0.05; b.add(new T.CylinderGeometry(0.7, 0.7, 1.5, 20), '#ffffff', { rot, gloss: 1, glow: 0.5 }); for (const s of [1, -1]) c.add(new T.CylinderGeometry(0.76, 0.76, 0.22, 20), '#2b3350', { at: [0, 0, s * 0.78], rot, gloss: 0.9 }); c.add(new T.CylinderGeometry(0.34, 0.34, 0.2, 12), '#e8edf8', { at: [0, 0, 0.98], rot, gloss: 1, glow: 0.2 });
    const z = [[0.18, 0.46], [-0.28, -0.04], [0, -0.04], [-0.16, -0.48], [0.32, 0.1], [0.04, 0.1]], s = new T.Shape(); z.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); const g = new T.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }); g.rotateX(-Math.PI / 2); c.add(g, '#ffffff', { at: [0, 0.62 + y, 0], size: 1.1, glow: 0.8 }); e.add(new T.CylinderGeometry(0.8, 0.8, 1.86, 20), '#fff', { rot }); return [b, c, e]; },
};
const cache = {};
export const foodShape = look => cache[look] ||= make[look]().map(k => k && k.build());
