// Every tuning number for Vipera 3D lives here. Units: 1 ≈ the width of a new snake.

export const R = 60;                    // planet radius
export const HUNT_TIME = 90;            // seconds to grow
export const BOSS_TIME = 60;            // seconds for the showdown
export const SEG = 0.5;                 // body length added per level

export const FOOD_COUNT = 480;
export const FOOD_RATE = 8;              // crumbs regrown per second across the whole planet
export const DROP_LIFE = 32;            // seconds before a piece of a bitten snake fades
export const POWER_EACH = 2;             // of each kind on the planet at once, spread as evenly as possible
export const POWER_TIME = 10;
export const POWER_WAIT = 10;            // seconds before a collected one comes back somewhere else (give or take a quarter)
export const POWERS = ['speed', 'armor', 'magnet'];
export const SPEED_BOOST = 1.45;
export const MAGNET_RANGE = 12;

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// --- Everything the Tweaks panel can change -----------------------------------
// TWEAKS holds the defaults. TUNE is the live copy the game reads, so a slider takes effect at once, mid-round.
export const TWEAKS = {
  rivals: 28, aggr1: 0.2, aggr15: 0.45, speed1: 0.88, speed15: 1, bossSize: 1, bossSpeed: 1, bossHit: 0.2,
  speed: 1, turn: 1, ease: 5.5, build: 0.17, stick: 1, zoom: 1, shake: 1, long: SEG, thick: 0.14,
  hunt: HUNT_TIME, boss: BOSS_TIME, food: FOOD_COUNT, regrow: FOOD_RATE, foodSize: 1, dropLife: DROP_LIFE,
  each: POWER_EACH, wait: POWER_WAIT, power: POWER_TIME, boost: SPEED_BOOST, magnet: MAGNET_RANGE, beacon: 1,
};
export const TUNE = { ...TWEAKS };

// --- Size curves -----------------------------------------------------------
export const radiusOf = L => 0.5 + TUNE.thick * Math.sqrt(Math.max(0, L - 1));
export const lengthOf = L => 3.2 * radiusOf(L) + TUNE.long * L;
export const speedOf = L => 8 * TUNE.speed * (1 + 0.22 * L / (L + 80));      // big = slightly faster
// ease: how gently a turn settles onto the new heading (lower = softer). build: seconds for a turn to reach full rate, so
// steering never snaps. bossHit: the most of you the boss can knock off with one hit that misses your head.
// How hard you steer follows how far you drag: a short drag is a gentle curve, a long one a full turn.
export const STICK = { dead: 8, touch: 62, mouse: 130, gentle: 0.16, curve: 1.4, keyTime: 0.3 };
export const TIGHTEST = 1.45;           // no snake turns in a circle smaller than this many body radii, or it would fold over itself
export const turnOf = L => Math.min(4.7 * TUNE.turn * (1 - 0.45 * L / (L + 60)), speedOf(L) / (TIGHTEST * radiusOf(L)));       // small = sharper (rad/s)
export const BOUNCE_TURN = 1.75;        // the most a bounce swings you round (rad): off to the side, never straight back along your own body
// Body thickness from head (t=0) to tail tip (t=1).
export const taper = t => t < 0.5 ? 1 : t < 0.95 ? 1 - 0.62 * Math.pow((t - 0.5) / 0.45, 1.35) : 0.38 - 0.1 * (t - 0.95) / 0.05;
// The mouth, in body radii: how far ahead of the head point it bites, how wide it scoops, plus the size of a crumb.
// It matches the drawn head, so whatever the jaws cover gets eaten at every size.
export const MOUTH = { bite: 0.65, scoop: 0.35, wide: 1.35, crumb: 0.68 };
// The tail tip (a rattle, or whatever that species has): the only part a smaller snake can bite. It takes a moment to grow back.
export const RATTLE = 0.05, RATTLE_MIN = 0.6, RATTLE_GROW = 1.2;

// --- Camera (shared with the AI, so rivals see exactly what a player their size would) ---
export const FOV = 40, TILT = 0.24;
export const zoomOf = L => (13 + 1.35 * Math.sqrt(L)) * TUNE.zoom;
export function cameraDistance(L, aspect) {
  return zoomOf(L) / Math.sqrt(clamp(aspect, 0.42, 2.4)) / Math.tan(FOV * Math.PI / 360);
}
// How far along the ground the screen reaches: up, down and sideways.
export function viewExtents(L, aspect) {
  const d = cameraDistance(L, aspect), half = FOV * Math.PI / 360;
  const cy = -Math.sin(TILT) * d, cz = R + Math.cos(TILT) * d;       // camera, in the up/normal plane
  const hit = (dx, dy, dz) => {                                     // ray → ground arc
    const b = cy * dy + cz * dz, c = cy * cy + cz * cz - R * R, q = b * b - c;
    if (q < 0) return R * Math.acos(R / Math.hypot(cy, cz));
    const t = -b - Math.sqrt(q);
    return R * Math.acos(clamp((cz + t * dz) / R, -1, 1));
  };
  const ray = a => hit(0, Math.sin(TILT + a), -Math.cos(TILT + a));
  const w = Math.tan(half) * aspect, n = Math.hypot(1, w);
  return { up: ray(half), down: ray(-half), side: hit(w / n, Math.sin(TILT) / n, -Math.cos(TILT) / n) };
}

// --- Difficulty ------------------------------------------------------------
export const TWEAKS_VERSION = 3;           // bump when defaults change, so saved copies of old defaults are refreshed
export const OLD_TWEAKS = { aggr15: [0.5, 0.32], speed15: [0.95] };
export const GONE_TWEAKS = { boss1: 0.6, boss15: 1.2 };       // sliders that no longer exist, kept so a tester's old values can still be reported
// 45 levels: three on each world, every one a little harder than the last. Nothing here depends on how big you get.
export const LEVELS = 45, EACH = 3;
export const worldOf = stage => Math.ceil(stage / EACH), firstOf = world => (world - 1) * EACH + 1;
export const bossSize = stage => 150 + 15 * (stage - 1);                            // 150 on level 1, 810 on level 45
export function difficulty(stage, tw = TWEAKS) {
  const k = (stage - 1) / (LEVELS - 1);
  return {
    rivals: tw.rivals,
    aggression: lerp(tw.aggr1, tw.aggr15, k),
    speed: lerp(tw.speed1, tw.speed15, k),
    skill: lerp(0.1, 0.8, k ** 1.2),                  // dodging, tail-nibbling, ramp use
    reaction: lerp(0.42, 0.16, k),           // seconds between decisions
    miss: lerp(0.45, 0.12, k),               // share of food a rival simply overlooks
    comfort: lerp(20, 70, k),               // past this level a rival gets lazier, so leaders don't run away
  };
}

// --- Progression -----------------------------------------------------------
export const ARENAS = ['Circuit Board', 'Clockwork Steampunk', 'Lunar Craters', 'Enchanted Forest',
  'Marble Bathhouse', 'Desert Canyon', 'Frozen Tundra', 'Fungi Kingdom', 'Volcanic Forge',
  'Candy Kingdom', 'Jungle Temple Ruins', 'Crystal Caverns', 'Pirate Treasure Cove',
  'Toxic Wasteland', 'Cosmic Nebula'];
// What stands where, per world. 64 evenly spread sites: 8 of them are ramps, kept as far apart as the planet allows; the
// rest follow this recipe and whatever is left over stays open ground.
// big: a block. tall: a round post. pair: two posts. slot: a gap only small snakes fit. trio: three slim posts to weave through.
// wall: a long low wall. corner: an L to turn around in. ring: a broken circle of stones.
// Small things are few, and a snake that has grown enough flattens them: thin posts and walls first, then stones, thick posts
// and finally whole blocks. smashAt: the size it takes. Ramps never break, but a giant can climb them from any side.
export const smashAt = o => o.type === 'ramp' ? Infinity : Math.round(o.type === 'circle' ? 130 * o.rad - 40 : Math.min(o.hx, o.hy) < 1.2 ? 120 : 100 * Math.min(o.hx, o.hy) + 60);
export const climbOf = r => Math.max(0.8, (r - 1.6) * 2.4);    // how tall a lip a snake of this thickness can climb onto
export const RAMPS = 8;
export const LAYOUT = [
  { big: 17, tall: 9, pair: 5, slot: 5, trio: 3 },                         // Circuit Board
  { big: 12, tall: 13, pair: 6, slot: 4, trio: 2, wall: 3 },               // Clockwork Steampunk
  { big: 9, tall: 9, pair: 5, trio: 2, ring: 5 },                          // Lunar Craters
  { big: 9, tall: 15, pair: 7, slot: 4, trio: 3 },                        // Enchanted Forest
  { big: 9, tall: 8, pair: 7, slot: 2, trio: 3, wall: 6, corner: 5 },     // Marble Bathhouse
  { big: 13, tall: 7, pair: 5, slot: 6, trio: 4, wall: 4 },               // Desert Canyon
  { big: 11, tall: 13, pair: 6, slot: 4, trio: 4, ring: 2 },               // Frozen Tundra
  { big: 6, tall: 17, pair: 9, slot: 3, trio: 3, ring: 1 },               // Fungi Kingdom
  { big: 14, tall: 11, pair: 6, slot: 4, trio: 3, wall: 3 },               // Volcanic Forge
  { big: 14, tall: 9, pair: 6, slot: 4, trio: 4, wall: 3 },               // Candy Kingdom
  { big: 12, tall: 8, pair: 4, slot: 4, trio: 2, wall: 9, corner: 7 },     // Jungle Temple Ruins
  { big: 9, tall: 12, pair: 7, slot: 4, trio: 4, ring: 4 },               // Crystal Caverns
  { big: 17, tall: 9, pair: 6, slot: 4, trio: 4, wall: 3 },                // Pirate Treasure Cove
  { big: 12, tall: 11, pair: 7, slot: 5, trio: 3, wall: 6 },              // Toxic Wasteland
  { big: 11, tall: 11, pair: 6, slot: 4, trio: 4, ring: 4 },               // Cosmic Nebula
];

export const bossBounty = (stage, timeLeft, killed, total = BOSS_TIME) =>
  Math.round((100 + 15 * stage) * (killed ? 1 + clamp(timeLeft / total, 0, 1) : 1));

// Prices are a long haul on purpose. A round pays about 350 coins early on and more in later levels, so the first upgrade
// takes two or three rounds and owning everything takes roughly a thousand. Nothing is ever out of reach without paying.
export const UPGRADES = {
  speed: { name: 'Speed', each: '+2% speed', at: n => `+${2 * n}% speed`, costs: [800, 2000, 4500, 9000, 16000] },
  size:  { name: 'Starting size', each: '+2 starting size', at: n => `start at size ${1 + 2 * n}`, costs: [700, 1800, 4000, 8000, 14000] },
  turn:  { name: 'Agility', each: '+2% sharper turns', at: n => `+${2 * n}% sharper turns`, costs: [600, 1500, 3500, 7000, 12500] },
  reach: { name: 'Big bite', each: '+3% wider mouth', at: n => `+${3 * n}% wider mouth`, costs: [600, 1500, 3500, 7000, 12500] },
  power: { name: 'Lasting power', each: '+0.6 s on power-ups', at: n => `+${(0.6 * n).toFixed(1)} s on power-ups`, costs: [500, 1300, 3000, 6000, 11000] },
  coins: { name: 'Trophy hunter', each: '+4% coins', at: n => `+${4 * n}% coins`, costs: [600, 1200, 2400, 4500, 8000] },
};
// Food looks for the shop. Bugs come with the game. They all taste the same: +1.
export const FOODS = [{ id: 'bugs', name: 'Bugs', cost: 0 }, { id: 'berries', name: 'Berries', cost: 2000 }, { id: 'eggs', name: 'Eggs', cost: 3000 }, { id: 'candies', name: 'Candies', cost: 4500 }, { id: 'stars', name: 'Stars', cost: 6000 }, { id: 'gems', name: 'Gems', cost: 8000 }];
// Perks, bought with scales only.
export const PERKS = {
  trail: { name: 'Stardust trail', about: 'Your snake leaves glitter behind it.', scales: 20 },
  shield: { name: 'Shield start', about: 'Every round begins with 6 seconds of armor.', scales: 30 },
};
export const SHIELD_START = 6;
export const startLevel = up => 1 + 2 * (up.size || 0);
export const speedBonus = up => 1 + 0.02 * (up.speed || 0);
export const turnBonus = up => 1 + 0.02 * (up.turn || 0);
export const reachBonus = up => 1 + 0.03 * (up.reach || 0);
export const powerTime = up => TUNE.power + 0.6 * (up.power || 0);
export const coinBonus = up => 1 + 0.04 * (up.coins || 0);

// pattern: bands | stripe | diamond | speckle | flow (colours slide along the body)
// head: a shape from snakemesh.js. Optional: mark (head stripes), snout, iris, slit (pupil), horn, rim, glow.
export const SKINS = [        // tail: the edible tip, from tail.js. crown and mask: the head's markings; the rest of the look comes from the head shape and body pattern
  { id: 'emerald', ink: '#1f7a22', name: 'Emerald Tree Boa', arena: 1,  cost: 0,    tail: 'lure', head: 'boa',    pattern: 'bands',     colors: ['#46c62c', '#46c62c', '#3ab32a', '#f4ffe0'], belly: '#eef08c', crown: 'fleck', mask: '#1c7a2c', iris: '#ffd83a', slit: 1, rim: '#d8ff6a' },
  { id: 'corn',    name: 'Corn Snake',       arena: 1,  cost: 1500,  tail: 'whip', head: 'slim',   pattern: 'diamond',   colors: ['#ffa53f', '#d93a1c'], belly: '#fff0d2', crown: 'spear', mask: '#b52c17', iris: '#ff7a2a', rim: '#ffd9a0' },
  { id: 'coral', ink: '#5a1020',   name: 'Coral Snake',      arena: 2,  cost: 3500,  tail: 'decoy', head: 'slim',   pattern: 'bands',     colors: ['#ee2f2f', '#ee2f2f', '#ffe04a', '#2b2733', '#ffe04a'], belly: '#ffd9a0', crown: 'coral', mask: 0, chin: '#3a3444', iris: '#ffcf3a', rim: '#ff9a8a' },
  { id: 'python', ink: '#23120b',  name: 'Ball Python',      arena: 3,  cost: 7000,  tail: 'ball', head: 'broad',  pattern: 'speckle',   colors: ['#5b3520', '#e9b25c'], belly: '#fbeed0', crown: 'python', mask: '#2e1a12', iris: '#e8a53a', slit: 1, rim: '#ffd9a0' },
  { id: 'cobra', ink: '#24260c',   name: 'King Cobra',       arena: 5,  cost: 12000, tail: 'spade', head: 'cobra',  pattern: 'chevron',   colors: ['#5f6128', '#5f6128', '#777a35', '#f0dc7c'], belly: '#f3e6a4', crown: 'cobra', mask: '#2f3014', iris: '#ff9a2a', rim: '#ffe98a' },
  { id: 'gaboon', ink: '#3a1f2e',  name: 'Gaboon Viper',     arena: 7,  cost: 18000, tail: 'leaf', head: 'horned', pattern: 'hourglass', colors: ['#d3a47c', '#73405c'], belly: '#ecd2ba', crown: 'leaf', mask: 0, iris: '#f7d9b0', iris2: '#a06a58', slit: 1, horn: '#f0d8b8' },
  { id: 'neon', ink: '#0b0f2b',    name: 'Neon Viper',       arena: 9,  cost: 26000, tail: 'lamp', head: 'viper',  pattern: 'stripe',    colors: ['#1d2550', '#28f5d5'], belly: '#ff4fa8', crown: 'circuit', mask: '#0b0f2b', glow: 0.5, iris: '#ff4fa8', slit: 1 },
  { id: 'solar',   name: 'Solar Wyrm',       arena: 11, cost: 36000, tail: 'flame', head: 'crest',  pattern: 'flow',      colors: ['#ffd83f', '#ff9d1f', '#f0391e', '#ff7a1a'], belly: '#fff2a8', crown: 'flame', top: '#ff9d1f', mask: '#a81c0c', glow: 0.3, iris: '#fff27a', slit: 1 },
  { id: 'galaxy',  name: 'Galaxy Serpent',   arena: 13, cost: 50000, tail: 'fan', head: 'frill',  pattern: 'nebula',    colors: ['#2c2790', '#ff86ec', '#4fcfff'], belly: '#58d3ff', crown: 'nebula', mask: '#150f52', glow: 0.3, iris: '#8ef0ff' },
  { id: 'rainbow', name: 'Rainbow Wyrm',     arena: 15, cost: 75000, tail: 'gem', head: 'wyrm',   pattern: 'flow',      colors: ['#ff4b4b', '#ffa53b', '#ffe84a', '#4fdc62', '#46b8ff', '#a86bff'], belly: '#ffffff', crown: 'prism', mask: '#6a2fc0', glow: 0.2, horn: '#fff7dc', iris: '#ffe84a', slit: 1 },
  { id: 'dawn', ink: '#4a1f4f', name: 'Dawn Adder', arena: 1, cost: 0, scales: 40, tail: 'fan', head: 'viper', pattern: 'flow', colors: ['#ff8fb0', '#ffb98a', '#ffe08a', '#b8a4ff'], belly: '#fff4e2', crown: 'prism', mask: '#7a3f8f', glow: 0.15, iris: '#ffe27a', slit: 1 },   // from here on: scales only
  { id: 'moon', ink: '#0a0e2a', name: 'Moonlit Krait', arena: 1, cost: 0, scales: 60, tail: 'lamp', head: 'slim', pattern: 'bands', colors: ['#28336f', '#28336f', '#34428a', '#eef2ff'], belly: '#dfe6ff', crown: 'spear', mask: '#121840', glow: 0.12, iris: '#a8d8ff', rim: '#b8c6ff' },
  { id: 'jade', ink: '#063a32', name: 'Jade Dragon', arena: 1, cost: 0, scales: 90, tail: 'flame', head: 'wyrm', pattern: 'chevron', colors: ['#1fb287', '#1fb287', '#2fcf9c', '#ffd76a'], belly: '#fff0b8', crown: 'leaf', mask: '#0b5a4a', horn: '#ffd76a', iris: '#ffd23f', slit: 1, rim: '#a8ffd8' },
  { id: 'aurora', ink: '#14204f', name: 'Aurora Boa', arena: 1, cost: 0, scales: 130, tail: 'fan', head: 'boa', pattern: 'flow', colors: ['#37f0b0', '#3cc8ff', '#8f7bff', '#ff7ad8'], belly: '#eafff6', crown: 'fleck', mask: '#1b2a6b', glow: 0.25, iris: '#d8fff0' },
  { id: 'phoenix', ink: '#4a0716', name: 'Phoenix', arena: 1, cost: 0, scales: 180, tail: 'flame', head: 'crest', pattern: 'nebula', colors: ['#c8182f', '#ffb02e', '#fff07a'], belly: '#ffe08a', crown: 'flame', top: '#ff7a1f', mask: '#7a0c1c', glow: 0.35, iris: '#fff27a', slit: 1 },
];
export const RIVAL_SKINS = [
  ['#ff5a5a', '#a81f42', '#ffe04a'], ['#ff9630', '#8c2f14', '#ffe08a'], ['#ffd23f', '#c26a10', '#fff0a0'], ['#46a8ff', '#1f4fb8', '#ffd84a'],
  ['#ae80ff', '#56309f', '#7dffb0'], ['#ff86ca', '#b52c86', '#fff06a'], ['#f3ecdb', '#8f7350', '#ff8a4a'], ['#4fdcdc', '#0f6a92', '#ffb84a'],
  ['#cd7a48', '#54281c', '#ffd27a'], ['#9aa5be', '#39415c', '#ff6a5a'],
].map(([a, b, iris], i) => ({ id: 'r' + i, pattern: ['bands', 'stripe', 'diamond', 'speckle', 'hourglass', 'diamond', 'chevron', 'flow', 'hourglass', 'speckle'][i], colors: i === 6 ? [a, a, '#e2d5ba', b] : i === 0 ? [a, a, b] : [a, b], belly: '#fff3da', iris, mask: b,
  crown: ['bar', 'spear', 'spear', 'blotch', 'spear', 'bar', 'spear', 'spear', 'leaf', 'blotch'][i], head: ['boa', 'viper', 'slim', 'broad', 'viper', 'slim', 'boa', 'crest', 'horned', 'broad'][i], slit: i % 2,
  tail: ['lure', 'spade', 'rattle', 'ball', 'leaf', 'rattle', 'whip', 'flame', 'leaf', 'decoy'][i] }));   // the two diamondbacks are the rattlesnakes
export const BOSS_SKIN = { id: 'boss', tail: 'rattle', pattern: 'diamond', colors: ['#3d1a35', '#ff4a2e'], belly: '#ffb02e', crown: 'demon', mask: '#1a0716', horn: '#4a2136', hornTip: '#ffc04a', glow: 0.3, iris: '#ffe03a', iris2: '#ff4a1e', rim: '#ff5a2e' };

export const NAMES = ['Mika', 'noodle_7', 'Zed', 'Pip', 'Juno', 'sssam', 'BoaConstance', 'Tomo', 'Ravi', 'lil fang',
  'Otto', 'Wren', 'hisstory', 'Kai', 'Bex', 'danger noodle', 'Nori', 'Uma', 'Slinky', 'Theo', 'Fig', 'Momo',
  'coil boy', 'Ines', 'Dax', 'Rattles', 'Poppy', 'Yuki', 'Sol', 'Ziggy', 'nope rope', 'Lena', 'Ash', 'Biscuit',
  'Vex', 'Quill', 'Hugo', 'Tansy', 'mr. scales', 'Echo', 'Jax', 'Olive'];
