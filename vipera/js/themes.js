// How each of the 15 worlds looks: ground, details, light, sky, floating motes, food colours and small ground clutter.
// Obstacles are in props.js; what stands where is LAYOUT in config.js.
import { BASE, DETAIL as D } from './ground.js';
import { MOTIF as M } from './sky.js';
import { box, ball, flat, slab, lathe, blend, rock, lerp } from './shapes.js';
import * as T from 'three';

// Small flat things scattered on the ground: always dull and low, so they never pass for food.
const pebble = k => rock(k, 0.4, 0.3, 0.32, '#ffffff', 3, { gloss: 0.05 });
const tuft = k => { for (let i = 0; i < 5; i++) { const a = i * 1.257; k.add(new T.ConeGeometry(0.07, 0.5, 3), '#ffffff', { at: [Math.cos(a) * 0.16, 0.18, Math.sin(a) * 0.16], rot: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], gloss: 0 }); } };
const plate = k => { k.add(slab(1, 0.12, 0.6, 0.08, 0.04), '#ffffff', { gloss: 0.4 }); for (const s of [1, -1]) k.add(slab(0.14, 0.18, 0.14, 0.06, 0.03), '#ffffff', { at: [s * 0.36, 0, 0], gloss: 0.8 }); };
const plank = k => k.add(slab(1.3, 0.1, 0.3, 0.03, 0.02), '#ffffff', { gloss: 0.1 });
const bone = k => { k.add(new T.CylinderGeometry(0.07, 0.07, 0.8, 6), '#ffffff', { at: [0, 0.08, 0], rot: [0, 0, Math.PI / 2] }); for (const s of [1, -1]) for (const t of [1, -1]) k.add(ball, '#ffffff', { at: [s * 0.42, 0.08, t * 0.07], size: 0.1 }); };
const shard = k => { for (const [x, h, r] of [[0, 0.6, 0.3], [0.22, 0.38, -0.5], [-0.2, 0.3, 0.6]]) k.add(flat(new T.ConeGeometry(0.12, h, 5)), '#ffffff', { at: [x, h / 2 - 0.05, 0], rot: [0, 0, r], gloss: 0.8, glow: 0.12 }); };
const crumb = k => { k.add(slab(0.8, 0.14, 0.14, 0.06, 0.05), '#ffffff', { gloss: 0.4 }); };

export const FOODS = ['orbs', 'gems', 'eggs', 'berries', 'bugs', 'stars', 'candies', 'sparks'];
// light: sky, earth, how much; sun and its strength. air: the glow at the planet's edge. ring: the faint outline around obstacles.
export const THEMES = [null,
  { food: { look: 'bugs', colors: ['#ff4d5e', '#ffd02e', '#ff8a2e', '#ff7fdc', '#fff4d0'] }, light: ['#dff4ff', '#7a5cd0', 1.55, '#fff0d6', 2.5], air: '#40d9f2', clear: '#2a1766', ring: '#99edda', clutter: [null, 520, ['#1d2f3b', '#22404a', '#5a5340', '#2a3a5c']] },
  { food: { look: 'gems', colors: ['#5af0ff', '#ff6a8a', '#b6ff5a', '#ffe95a', '#ff9af0'] },                    // 2 Clockwork Steampunk
    ground: { panel: true, base: s => BASE.metal(s, { a: '#5a4038', b: '#6b4a3a', gap: '#2a1a20', rivet: '#a87a45', n: 6 }), tint: ['#2c2038', 0.45], rail: '#b0803a', seam: '#1e1218' },
    details: [D.gearHole('#1f1420', '#9a7040', '#6a4a35'), D.grille('#7d5a3c', '#1e1218', '#ff9a2a'), D.gearHole('#241822', '#a8623c', '#5a4038'), D.grille('#6a4a3a', '#1e1218', '#ff8a1a')], spots: [90, 3, 5.5, 0.9, 0.16],
    light: ['#ffe8c8', '#5a3a6a', 1.5, '#ffdf9e', 2.6], air: '#ffb45a', clear: '#3a1f33', ring: null, clutter: [plate, 340, ['#3f2c2a', '#7a5838', '#4a3a46', '#5c4232']],
    sky: { stops: ['#2c1838', '#6a3040', '#c86a3c', '#f0a850', '#a04a3c', '#3a1c34'], blobs: [[0.2, 0.5, 0.25, '#ffd98a', 0.6], [0.7, 0.45, 0.3, '#ffb060', 0.5], [0.45, 0.2, 0.2, '#ff8a5a', 0.4]], motif: M.all(M.clouds('#8a4240', '#c87850', 26, 1.4, 0.4), M.gears(['#4a2430', '#6a3438', '#8a4a3a'])) },
    motes: ['#ffc97a', 220, 1.1, 0.5, 6], haze: '#7a3c3a' },
  { food: { look: 'orbs', colors: ['#ff5a6a', '#ffd23a', '#4fe07a', '#ff7fdc', '#ff9a3c'] },                    // 3 Lunar Craters
    ground: { base: s => BASE.soft(s, { a: '#8f8cab', b: '#a3a0be', c: '#b5b2cc', fleck: 240, scale: 5, grain: 0.05, seed: 31 }), scale: 44, tint: ['#5d5a88', 0.55] },
    details: [D.crater('#6d6a90', '#cbc8e0', '#7d7aa0'), D.crater('#66638a', '#c2bfda', '#77749a'), D.crater('#72709a', '#d4d1e8', '#8683a8'), D.cracks('#66638a', '#c2bfda')], spots: [150, 2, 7.5, 1, 0],
    light: ['#eef2ff', '#3a3570', 1.35, '#fff6e0', 3], air: '#8fa8ff', clear: '#0b0920', clutter: [pebble, 460, ['#7a77a0', '#9a97b8', '#6a6790', '#b0adc8']],
    sky: { stops: ['#07061a', '#120e33', '#1d1748', '#120e33', '#07061a'], blobs: [[0.7, 0.4, 0.3, '#4a3aa0', 0.4], [0.2, 0.65, 0.25, '#2a5aa0', 0.35]], stars: 1100, motif: M.all(M.planet(0.24, 0.42, 9, '#3f8cf0', '#58c878', '#d8f0ff'), M.planet(0.74, 0.62, 4, '#e8a05a', '#c87840', '#ffe0b0', '#ffe6c0')) },
    motes: ['#cfd4ff', 120, 0.7, 0.25, 4], haze: '#1d1748' },
  { food: { look: 'berries', colors: ['#ff4d6a', '#ffd23a', '#7ae0ff', '#ff8af0', '#ff9a3c'] },                 // 4 Enchanted Forest
    ground: { base: s => BASE.soft(s, { a: '#2f7a55', b: '#3a8a55', c: '#4c9a52', fleck: 260, scale: 7, grain: 0.12, seed: 41 }), scale: 40, tint: ['#15505c', 0.6] },
    details: [D.flora(['#5cb85a', '#3f9a58', '#7acb5a'], ['#e8e4ff', '#ffd6ee']), D.rune('#5c7a78', '#a8f0d0', '#58ffb8'), D.flora(['#4aa860', '#6cc05a', '#358a5a'], null, 12), D.spots('#3f7450', '#25584a')], spots: [170, 2.4, 4.6, 0.95, 0.75],
    light: ['#e6ffe8', '#2a4a80', 1.5, '#fff2c0', 2.5], air: '#6affc4', clear: '#0f2f3c', clutter: [tuft, 900, ['#5cba5c', '#48a45e', '#7cc85c', '#3a925c']],
    sky: { stops: ['#0c2a44', '#125060', '#1f7a70', '#2a8a70', '#14505c', '#0a2438'], blobs: [[0.3, 0.4, 0.3, '#8affc0', 0.4], [0.75, 0.55, 0.28, '#ffe98a', 0.35], [0.55, 0.2, 0.2, '#6ad8ff', 0.35]], stars: 160, starColors: ['#eaffb0', '#a8ffd8'], motif: M.all(M.rays('#d8ffb0', 26), M.pillars(['#0d3a44', '#14504e', '#1b6458'], 1.2, 0.5, 0.75)) },
    motes: ['#e8ff8a', 420, 1.7, 0.35, 5], haze: '#14505c' },
  { food: { look: 'berries', colors: ['#ff3d5a', '#ff9a1f', '#8a4dff', '#ff4fc0', '#1f9aff'] },                    // 5 Marble Bathhouse
    ground: { panel: true, base: s => BASE.tiles(s, { a: '#cfc6d2', b: '#e2d9da', gap: '#a89cb8', n: 8, vein: 0.55, veinColor: '#a99fc0', split: 0.22, rough: 0.2 }), tint: ['#a8a4d4', 0.5], rail: '#4a74b8', seam: '#d8ac54' },
    details: [D.pool('#e8e0dc', '#2f9fc0', '#9af4f0', 0.35, '#4a74b8'), D.mosaic('#4a74b8', '#e8e0dc', '#d8ac54', '#8f86b0'), D.pool('#e8e0dc', '#2f9fc0', '#9af4f0', 0.35, '#c4607a'), D.mosaic('#c4607a', '#f0e8e0', '#3aa8a8', '#8f86b0')], spots: [80, 3.6, 6.6, 1, 0.4],
    light: ['#fff4ea', '#8a86d0', 1.45, '#ffeccc', 2.1], air: '#ffe0c0', clear: '#5a5a9a', clutter: [slabTile => slabTile.add(slab(0.5, 0.06, 0.5, 0.06, 0.02), '#ffffff', { gloss: 0.7 }), 260, ['#8fa8d0', '#c8b4c0', '#b8c4d8', '#d4c090']],
    sky: { stops: ['#5c62b0', '#8f8ad0', '#e0b0c8', '#ffd8b8', '#c8a0c8', '#6a68b0'], blobs: [[0.25, 0.45, 0.3, '#fff0d0', 0.7], [0.7, 0.5, 0.3, '#a8f0f0', 0.45], [0.5, 0.75, 0.25, '#ffc0c8', 0.5]], motif: M.all(M.arches('#fff0ec', '#6a5a9a'), M.clouds('#e8c8dc', '#ffffff', 26, 1.5, 0.26)) },
    motes: ['#ffffff', 160, 2.2, 0.7, 7], haze: '#b498c8' },
  { food: { look: 'eggs', colors: ['#4fd8ff', '#ff4d7a', '#fff6d8', '#8affa0', '#c88aff'] },                    // 6 Desert Canyon
    ground: { base: s => BASE.soft(s, { a: '#cf9560', b: '#dba56c', c: '#e8b87e', fleck: 130, scale: 5, grain: 0.05, ripple: 0.05, seed: 61 }), scale: 42, tint: ['#b0625a', 0.5] },
    details: [D.cracks('#9a5c44', '#f4cc98'), D.drift('#efc48c', '#b87c56'), D.cracks('#a0624a', '#f4cc98'), D.spots('#c08058', '#a06848')], spots: [130, 2.8, 6, 0.9, 0],
    light: ['#fff0d8', '#8a3a6a', 1.45, '#ffe2a8', 2.7], air: '#ffc48a', clear: '#c8604a', clutter: [k => { pebble(k); }, 420, ['#a8583e', '#c87a50', '#94483c', '#dba070']],
    sky: { stops: ['#5a3a8a', '#c0507a', '#ff8a5a', '#ffc070', '#e8705a', '#7a3a6a'], blobs: [[0.3, 0.45, 0.22, '#fff0b0', 0.95], [0.3, 0.45, 0.06, '#ffffff', 1], [0.75, 0.5, 0.3, '#ffb07a', 0.5]], motif: M.all(M.clouds('#d86a6a', '#ffb088', 22, 1.3, 0.35), M.mesas(['#a84a6a', '#983f58', '#7e3450'])) },
    motes: ['#ffe0a8', 200, 0.9, 0.12, 3], haze: '#c0607a' },
  { food: { look: 'gems', colors: ['#ff3d5a', '#ff9a1f', '#a04dff', '#ff4fc0', '#ffe02e'] },                    // 7 Frozen Tundra
    ground: { base: s => BASE.plates(s, { a: '#7fb4dc', b: '#94c6e8', gap: '#5a94cc', n: 7, width: 0.05, wild: 0.95, seed: 71, bevel: 0.1 }), scale: 46, tint: ['#5a7cc8', 0.55] },
    details: [D.drift('#eaf6ff', '#a8cdec'), D.cracks('#5a94cc', '#dff4ff'), D.spots('#e4f2ff', '#a8cdec'), D.drift('#dceeff', '#9cc4e8')], spots: [170, 3, 7, 0.95, 0],
    light: ['#eaf6ff', '#4a5ac0', 1.5, '#ffeedd', 2.2], air: '#a8f0ff', clear: '#1a2a66', clutter: [k => { k.add(ball, '#ffffff', { size: [0.5, 0.14, 0.4], gloss: 0.2 }); }, 380, ['#cfe4f8', '#bcd8f2', '#e0effc', '#a8cbea']],
    sky: { stops: ['#0e1440', '#1c2c70', '#2c5a9a', '#3a7ab0', '#1f3a80', '#0e1440'], blobs: [[0.5, 0.6, 0.3, '#7ad8ff', 0.3]], stars: 520, motif: M.aurora(['#5affb0', '#58d8ff', '#b07aff']) },
    motes: ['#ffffff', 620, 0.9, -1.1, 12], haze: '#2c4a90' },
  { food: { look: 'bugs', colors: ['#ff4d4d', '#ffe03a', '#5ae8ff', '#b8ff4a', '#ff9a3c'] },                    // 8 Fungi Kingdom
    ground: { base: s => BASE.soft(s, { a: '#5e4a86', b: '#6d5592', c: '#7d629c', fleck: 180, scale: 7, grain: 0.08, seed: 81 }), scale: 40, tint: ['#2f5a80', 0.65] },
    details: [D.spots('#8a6ea8', '#4a3a72'), D.flora(['#4fb08a', '#3a9484', '#66c494'], null, 11), D.rune('#6a5590', '#a898d8', '#5affc8'), D.spots('#55a088', '#40766e')], spots: [190, 2, 4.6, 0.95, 0.5],
    light: ['#f4e8ff', '#3a4aa0', 1.5, '#ffe6c8', 2.4], air: '#d08aff', clear: '#2c1a50', clutter: [k => { k.add(lathe([[0.1, 0], [0.07, 0.22], [0.3, 0.2], [0.24, 0.32], [0, 0.4]], 10), '#ffffff', { gloss: 0.2 }); }, 420, ['#8a74b0', '#5f9a8c', '#a084b4', '#6f62a0']],
    sky: { stops: ['#2a1a58', '#5a3088', '#a04f9a', '#e8849a', '#7a4498', '#2f1e60'], blobs: [[0.3, 0.45, 0.28, '#ffd0a8', 0.5], [0.72, 0.5, 0.26, '#7ae8e0', 0.35]], stars: 140, starColors: ['#d8ffd0', '#ffd8f8'], motif: M.shrooms(['#7a3a90', '#4a5aa8', '#9a4a88', '#3a7a90']) },
    motes: ['#b8ffd8', 380, 1.5, 0.45, 6], haze: '#5a3080' },
  { food: { look: 'gems', colors: ['#5ae8ff', '#b8ff4a', '#fff2f8', '#ff7af0', '#7dffc8'] },                    // 9 Volcanic Forge
    ground: { base: s => BASE.plates(s, { a: '#3f3750', b: '#4b425c', gap: '#5a1a14', n: 6, width: 0.035, glow: 0.8, seed: 91, warp: 0.35 }), scale: 44, tint: ['#221a38', 0.5], glow: ['#ff5414', 1.0] },
    details: [D.pool('#2c2438', '#e8480c', '#ffc43a', 1), D.cracks('#241c30', '#5a5068'), D.grille('#5a5068', '#1c1424', '#ff7a1c'), D.pool('#2c2438', '#e8480c', '#ffc43a', 1)], spots: [90, 2.6, 5.4, 1, 0.9],
    light: ['#ffe0d0', '#7a2a3a', 1.3, '#ffd0a0', 2.4], air: '#ff7a3a', clear: '#220a18', clutter: [pebble, 420, ['#352c46', '#564c68', '#2a2238', '#4a3f5c']],
    sky: { stops: ['#160816', '#3a0f20', '#8a2418', '#d8541c', '#5a1a1c', '#1a0a18'], blobs: [[0.25, 0.55, 0.26, '#ff8a2a', 0.7], [0.7, 0.5, 0.3, '#ff4a1c', 0.5], [0.5, 0.8, 0.2, '#ffc04a', 0.35]], motif: M.all(M.clouds('#2a0f1c', '#5a2020', 30, 1.7, 0.5), M.pillars(['#1c0a18', '#2c0f1c', '#3c1418'], 2, 0.6, 0.55)) },
    motes: ['#ff9a3a', 420, 1.2, 1.5, 9], haze: '#3a1220' },
  { food: { look: 'stars', colors: ['#ff2f55', '#7a3dff', '#1f9aff', '#ff7a1f', '#12b886'] },                   // 10 Candy Kingdom
    ground: { base: s => BASE.soft(s, { a: '#eab0c4', b: '#f0bfcc', c: '#f4ccd2', scale: 5, grain: 0.02, seed: 101 }), scale: 44, tint: ['#c8a0e0', 0.55] },
    details: [D.swirl('#f8dcdc', '#dfa0b8'), D.drift('#fbe4dc', '#d898b4'), D.swirl('#c8ead8', '#9accc0'), D.spots('#f6d4d4', '#dc9cb6')], spots: [120, 2.6, 6, 0.8, 0],
    light: ['#fff4f4', '#a880d0', 1.45, '#fff0d8', 2.1], air: '#ffd0f0', clear: '#c880c8', clutter: [crumb, 320, ['#d890ac', '#f2dcd4', '#c4a0d0', '#a8ccc0']],
    sky: { stops: ['#8a80e0', '#c090e8', '#ff9ec8', '#ffd0c0', '#f0a0d0', '#9a88e0'], blobs: [[0.25, 0.5, 0.3, '#fff0d8', 0.6], [0.7, 0.5, 0.28, '#a8f0e8', 0.4]], motif: M.all(M.clouds('#f8b8dc', '#fff0f6', 30, 1.6, 0.5), M.sweets(['#ff6a9a', '#58c8b0', '#a07af0'])) },
    motes: ['#ffffff', 160, 1.2, 0.3, 5], haze: '#d088c8' },
  { food: { look: 'berries', colors: ['#ff4d5e', '#ffd21f', '#ff7af0', '#4fd8ff', '#ff8a1f'] },                 // 11 Jungle Temple Ruins
    ground: { panel: true, base: s => BASE.tiles(s, { a: '#7f7a5e', b: '#928a68', gap: '#3c4a34', n: 7, mossy: 1, moss: '#4a8a48', rough: 0.3, split: 0.35, width: 0.045, bevel: 0.08 }), tint: ['#2c5a50', 0.6], rail: '#a8885a', seam: '#2f4a38' },
    details: [D.rune('#a09674', '#5c5842', '#3affb8'), D.flora(['#5cae4a', '#3f8a48', '#86c050'], null, 14), D.rune('#948a6a', '#5c5842', '#ffc84a'), D.flora(['#4a9a4c', '#6fb84e'], ['#fff0e0'], 10)], spots: [150, 2.4, 5, 0.95, 0.6],
    light: ['#f4ffe0', '#2f5a6a', 1.5, '#fff0b8', 2.5], air: '#d0ff9a', clear: '#1f4a44', clutter: [tuft, 700, ['#5cae4a', '#3f8a48', '#86c050', '#4a9a5c']],
    sky: { stops: ['#1c5a5c', '#3a8a70', '#8ac080', '#e8e0a0', '#5a9a78', '#1f5450'], blobs: [[0.3, 0.4, 0.28, '#fff8c0', 0.8], [0.75, 0.55, 0.26, '#b0f0a0', 0.4]], motif: M.all(M.rays('#fffbd0', 34, 0.18), M.pillars(['#1f5a4c', '#2c6a50', '#164a48'], 1, 0.5, 0.8), M.clouds('#7ab890', '#c8e8b0', 18, 1.4, 0.2)) },
    motes: ['#fff2a0', 260, 1.2, 0.25, 5], haze: '#3a7a64' },
  { food: { look: 'eggs', colors: ['#ffd23a', '#ff6a4a', '#fff6e0', '#ff9a2e', '#d8ff5a'] },                    // 12 Crystal Caverns
    ground: { base: s => BASE.plates(s, { a: '#3a3466', b: '#463e76', gap: '#5a4aa0', n: 7, width: 0.035, glow: 0.75, seed: 121, warp: 0.4, bevel: 0.12 }), scale: 46, tint: ['#1c2a5c', 0.55], glow: ['#6a5aff', 0.7] },
    details: [D.pool('#54498a', '#2a5ab0', '#7ae8ff', 0.7), D.cracks('#241f4c', '#6a5fa0'), D.spots('#544a8a', '#2c2658'), D.pool('#54498a', '#6a2aa0', '#ff9af0', 0.6)], spots: [120, 2.4, 5, 0.95, 0.55],
    light: ['#e4dcff', '#3a5ac0', 1.35, '#ffe8f4', 2.2], air: '#9a7aff', clear: '#130c33', clutter: [shard, 420, ['#6a5ab0', '#5a7ab8', '#7a5aa8', '#4a4490']],
    sky: { stops: ['#0e0a2c', '#241a5a', '#3f2a86', '#2c4a9a', '#241a5a', '#0e0a2c'], blobs: [[0.25, 0.45, 0.26, '#c06aff', 0.5], [0.7, 0.55, 0.28, '#3ac8ff', 0.45], [0.5, 0.2, 0.18, '#ff7ad0', 0.35]], stars: 220, motif: M.shards(['#4a2f9a', '#2f5aa8', '#7a3a9a', '#2a7a98']) },
    motes: ['#c8b8ff', 260, 1.2, 0.3, 5], haze: '#241a5a' },
  { food: { look: 'gems', colors: ['#ff3d4f', '#ff4fc8', '#8a4dff', '#1fd06a', '#1f9aff'] },                   // 13 Pirate Treasure Cove
    ground: { base: s => BASE.soft(s, { a: '#d9b478', b: '#e4c488', c: '#ecd09a', fleck: 150, scale: 6, grain: 0.05, ripple: 0.025, seed: 131 }), scale: 42, tint: ['#c88a62', 0.45], water: ['#1f9ab0', '#35c4c4', '#f4fff4'] },
    details: [D.wood('#a8744c', '#96643f', '#4a3630'), D.drift('#f2dcac', '#c89a66'), D.spots('#d0a46c', '#b88a5a'), D.drift('#f0d8a4', '#c89a66')], spots: [110, 2.6, 5, 0.95, 0],
    light: ['#fff6e0', '#5a6ac0', 1.45, '#ffedc4', 2.4], air: '#a8f4ff', clear: '#2a8aa8', clutter: [plank, 260, ['#94684a', '#b88a60', '#7a5440', '#c89c70']],
    sky: { stops: ['#2a7ac0', '#5ab8e0', '#ffe0b0', '#ffb080', '#3a9ab8', '#1f6a98'], blobs: [[0.3, 0.42, 0.24, '#fff4c0', 0.9], [0.75, 0.45, 0.28, '#ffc8a0', 0.5]], motif: M.all(M.clouds('#f8c8a0', '#fff6e4', 30, 1.6, 0.45), M.ships('#4a5a80', '#fff0dc')) },
    motes: ['#fff8d0', 140, 1.0, 0.2, 4], haze: '#6aa8c0' },
  { food: { look: 'bugs', colors: ['#ff4fa0', '#4fe8ff', '#fff2e0', '#ff6a3a', '#c88aff'] },                    // 14 Toxic Wasteland
    ground: { base: s => BASE.plates(s, { a: '#6a664c', b: '#777255', gap: '#4a4838', n: 8, width: 0.045, seed: 141, warp: 0.35 }), scale: 44, tint: ['#3f4a3c', 0.65] },
    details: [D.pool('#4c4a38', '#4f9a14', '#c8ff4a', 0.85, '#3a3f2a'), D.hazard('#c8a030', '#3a3840'), D.cracks('#3c3a2e', '#8f8a68'), D.pool('#4c4a38', '#4f9a14', '#c8ff4a', 0.85, '#3a3f2a')], spots: [120, 2.6, 5.4, 0.95, 0.75],
    light: ['#f4ffd8', '#5a3a6a', 1.4, '#ffefb0', 2.4], air: '#c8ff5a', clear: '#33402a', clutter: [k => { rock(k, 0.4, 0.24, 0.3, '#ffffff', 9, { gloss: 0.1 }); }, 420, ['#54513e', '#827d5e', '#454550', '#6a5240']],
    sky: { stops: ['#2a2c3c', '#4a5a3c', '#98a040', '#e0d060', '#6a703c', '#2c2f38'], blobs: [[0.3, 0.45, 0.25, '#f8ffa0', 0.6], [0.7, 0.5, 0.3, '#a8d840', 0.4]], motif: M.all(M.clouds('#5a6038', '#98a050', 34, 1.8, 0.4), M.stacks('#2f3438', '#c8d080')) },
    motes: ['#d0ff6a', 260, 1.4, 0.6, 6], haze: '#5a6440' },
  { food: { look: 'stars', colors: ['#ff5a6a', '#ffd83a', '#8affa8', '#fff2ff', '#ff9a3c'] },                    // 15 Cosmic Nebula
    ground: { base: s => BASE.space(s, { a: '#241c5c', b: '#33277a', c: '#5a2f8c', d: '#2f5aa0', seed: 151 }), scale: 50, tint: ['#141040', 0.5], glow: ['#a8b4ff', 0.8] },
    details: [D.vortex('#4a2f8a', '#7a8aff', '#ffd8ff'), D.vortex('#2a4a90', '#5ad0ff', '#f0e8ff'), D.rune('#352a78', '#8a7ae0', '#ffd36a'), D.vortex('#6a2f8a', '#ff7ae0', '#fff0ff')], spots: [90, 3, 6.4, 0.9, 0.7],
    light: ['#ece4ff', '#5a3ac0', 1.45, '#fff0e0', 2.4], air: '#c07aff', clear: '#0c0626', clutter: [pebble, 240, ['#4a3f86', '#5f529c', '#3a3070', '#7466ac']],
    sky: { stops: ['#0a0524', '#1c0f4c', '#3a1a78', '#5a2490', '#241458', '#0a0524'], blobs: [[0.22, 0.45, 0.28, '#ff5ad0', 0.6], [0.6, 0.35, 0.28, '#4a8aff', 0.55], [0.82, 0.6, 0.26, '#ff8a5a', 0.45], [0.45, 0.7, 0.22, '#4affd8', 0.3], [0.24, 0.45, 0.1, '#fff0ff', 0.6]], stars: 1300, motif: M.all(M.planet(0.55, 0.5, 7, '#ff9a6a', '#ffc890', '#fff0c8', '#ffe0ff'), M.planet(0.1, 0.62, 4.5, '#5ac8e8', '#8af0e0', '#ffffff'), M.planet(0.86, 0.3, 3, '#c88aff', '#8a5ae0', '#ffffff')) },
    motes: ['#d8c8ff', 300, 1.1, 0.2, 5], haze: '#2a1460' },
];
