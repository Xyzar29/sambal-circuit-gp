// Sambal Circuit GP — roster, items and tuning. All names/art/music are original.
export const VIEW_W = 1280, VIEW_H = 720;
export const LAPS = 5;
export const TRACK_HALF = 118;          // asphalt half-width in world units
export const SAMPLES = 720;             // centreline samples around the loop

// Player-selectable karts: stats trade top speed against acceleration and grip.
export const PLAYER_KARTS = [
  { name:'RARA',  kart:'Chili Comet',  body:'#e63b2e', trim:'#ffd23f', suit:'#7a160e',
    speed:1.04, accel:0.96, grip:0.98, blurb:'Fastest on the straights' },
  { name:'BIMO',  kart:'Lagoon Bolt',  body:'#12a5b4', trim:'#e8fbff', suit:'#07525c',
    speed:0.99, accel:1.06, grip:1.02, blurb:'Launches out of corners' },
  { name:'SINTA', kart:'Orchid Viper', body:'#8b3fd9', trim:'#ffb3e2', suit:'#3d1663',
    speed:1.00, accel:1.00, grip:1.10, blurb:'Drift queen, holds any line' },
  { name:'GEDE',  kart:'Volcano Ox',   body:'#f07d18', trim:'#3a2a1a', suit:'#6b3405',
    speed:1.02, accel:0.99, grip:0.94, blurb:'Heavy, hard to spin out' },
];

// The seven rivals who fill the grid. skill = pace, nerve = item aggression.
export const RIVALS = [
  { name:'KIKO', kart:'Palm Runner',  body:'#2fb84f', trim:'#eaffea', suit:'#14532a', skill:0.985, nerve:0.7 },
  { name:'NARA', kart:'Coral Dart',   body:'#ff6fa5', trim:'#fff0f6', suit:'#7a1e44', skill:0.995, nerve:0.5 },
  { name:'TONO', kart:'Coconut Cab',  body:'#8a5a33', trim:'#ffe9c9', suit:'#40260f', skill:0.965, nerve:0.9 },
  { name:'AYU',  kart:'Monsoon Wing', body:'#3f6fe0', trim:'#dbe7ff', suit:'#16295e', skill:1.000, nerve:0.6 },
  { name:'RIAN', kart:'Bamboo Arrow', body:'#c9b458', trim:'#2e4a1e', suit:'#574a12', skill:0.975, nerve:0.8 },
  { name:'DEWI', kart:'Frangipani',   body:'#f2f0e6', trim:'#e63b2e', suit:'#8c2b20', skill:0.990, nerve:0.4 },
  { name:'BARA', kart:'Ember Hog',    body:'#33383f', trim:'#ff8c1a', suit:'#101216', skill:0.955, nerve:1.0 },
];

export const ITEMS = {
  sambal:  { label:'SAMBAL BOOST',  icon:'🌶', color:'#e63b2e', blurb:'Chili-fire speed burst' },
  coconut: { label:'COCONUT CANNON',icon:'🥥', color:'#8a5a33', blurb:'Fires ahead, spins a rival' },
  bubble:  { label:'BUBBLE SHIELD', icon:'🫧', color:'#39c2d7', blurb:'Blocks one hit' },
  durian:  { label:'DURIAN DROP',   icon:'🍈', color:'#7fae2e', blurb:'Spiky trap behind you' },
  squall:  { label:'MONSOON SQUALL',icon:'🌧', color:'#3f6fe0', blurb:'Slows everyone ahead' },
};

// Position-weighted item table: leaders defend, tail-enders get the fireworks.
export function rollItem(place, field, rand) {
  const back = (place - 1) / Math.max(1, field - 1); // 0 = leading, 1 = last
  const table = [
    ['sambal',  2 + back * 6],
    ['coconut', 4],
    ['bubble',  5 - back * 3],
    ['durian',  4 - back * 2],
    ['squall',  back > 0.35 ? (back - 0.35) * 7 : 0],
  ];
  let total = 0; for (const [, w] of table) total += w;
  let r = rand() * total;
  for (const [id, w] of table) { r -= w; if (r <= 0) return id; }
  return 'coconut';
}

export const DIFFICULTIES = [
  { id:'chill', label:'CHILL', aiPace:0.93, blurb:'Sunday cruise' },
  { id:'pro',   label:'PRO',   aiPace:0.985, blurb:'A real grand prix' },
  { id:'turbo', label:'TURBO', aiPace:1.03, blurb:'No mercy at the volcano' },
];

export const ORDINAL = ['1st','2nd','3rd','4th','5th','6th','7th','8th'];
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.---';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
// Small deterministic RNG so decorations and shot scenes are stable.
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export function angleWrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
