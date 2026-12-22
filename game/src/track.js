// The island circuit: a closed Catmull-Rom loop around a chili volcano,
// with a dirt shortcut, boost pads, item rows and seeded scenery.
import { SAMPLES, TRACK_HALF, mulberry, clamp } from './config.js';

export const WORLD_W = 3000, WORLD_H = 2100;

// Control points, clockwise from the start straight (bottom). The loop gives a
// fast bottom straight, an east sweeper, a volcano hairpin and a beach esses.
const CONTROL = [
  [560, 1620], [1240, 1720], [1980, 1620], [2500, 1300], [2400, 840],
  [2640, 440], [2060, 270], [1440, 460], [1010, 250], [540, 430],
  [320, 850], [640, 1150],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export const centre = [];   // {x,y,tx,ty,nx,ny,curve}
for (let i = 0; i < SAMPLES; i++) {
  const f = i / SAMPLES * CONTROL.length;
  const k = Math.floor(f), t = f - k, n = CONTROL.length;
  const p = j => CONTROL[(k + j + n) % n];
  centre.push({
    x: catmull(p(-1)[0], p(0)[0], p(1)[0], p(2)[0], t),
    y: catmull(p(-1)[1], p(0)[1], p(1)[1], p(2)[1], t),
    tx: 0, ty: 0, nx: 0, ny: 0, curve: 0,
  });
}
for (let i = 0; i < SAMPLES; i++) {
  const a = centre[(i - 2 + SAMPLES) % SAMPLES], b = centre[(i + 2) % SAMPLES];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const c = centre[i];
  c.tx = dx / len; c.ty = dy / len; c.nx = -c.ty; c.ny = c.tx;
  const ahead = centre[(i + 26) % SAMPLES];
  c.curve = Math.abs(Math.atan2(ahead.y - c.y, ahead.x - c.x) - Math.atan2(c.ty, c.tx));
  if (c.curve > Math.PI) c.curve = Math.PI * 2 - c.curve;
}
export const LAP_LENGTH = (() => {
  let s = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = centre[i], b = centre[(i + 1) % SAMPLES];
    s += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return s;
})();

export const at = (i, lateral = 0) => {
  const c = centre[((Math.round(i) % SAMPLES) + SAMPLES) % SAMPLES];
  return { x: c.x + c.nx * lateral, y: c.y + c.ny * lateral, angle: Math.atan2(c.ty, c.tx), c };
};

// Nearest centreline sample near a hint index (karts only move so far per frame).
export function nearest(x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let o = -110; o <= 110; o += 2) {
    const i = ((hint + o) % SAMPLES + SAMPLES) % SAMPLES;
    const dx = centre[i].x - x, dy = centre[i].y - y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let o = -2; o <= 2; o++) {
    const i = ((best + o) % SAMPLES + SAMPLES) % SAMPLES;
    const dx = centre[i].x - x, dy = centre[i].y - y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const c = centre[best];
  const lateral = (x - c.x) * c.nx + (y - c.y) * c.ny;
  return { index: best, dist: Math.sqrt(bestD), lateral };
}

// Dirt shortcut cutting the west esses: a straight chord between two samples.
const CUT_A = at(SAMPLES * 0.795), CUT_B = at(SAMPLES * 0.905);
export function cutDist(x, y) {
  const ax = CUT_A.x, ay = CUT_A.y, bx = CUT_B.x, by = CUT_B.y;
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1);
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}
export const CUT = { a: CUT_A, b: CUT_B };

// Surface under a point: asphalt is fast, kerb neutral, dirt shortcut quick
// but narrow, grass and sand drag hard.
export function surfaceAt(x, y, near) {
  if (near.dist <= TRACK_HALF) return { kind: 'asphalt', grip: 1, drag: 0 };
  if (cutDist(x, y) <= 62) return { kind: 'dirt', grip: 0.82, drag: 0.25 };
  if (near.dist <= TRACK_HALF + 34) return { kind: 'kerb', grip: 0.95, drag: 0.15 };
  return { kind: 'grass', grip: 0.62, drag: 1.6 };
}

// Item rows and boost pads, placed as fractions of a lap.
export const ITEM_ROWS = [0.07, 0.21, 0.36, 0.50, 0.64, 0.79, 0.86].map(f => ({
  index: Math.floor(f * SAMPLES),
  boxes: [-62, 0, 62].map(lat => ({ ...at(f * SAMPLES, lat), taken: 0 })),
}));
export const BOOST_PADS = [0.155, 0.44, 0.715, 0.965].map(f => ({
  ...at(f * SAMPLES, f === 0.44 ? -40 : 30), index: Math.floor(f * SAMPLES),
}));

// Seeded scenery, kept clear of the asphalt.
export const SCENERY = (() => {
  const rand = mulberry(20261223), items = [];
  let guard = 0;
  while (items.length < 240 && guard++ < 6000) {
    const x = 120 + rand() * (WORLD_W - 240), y = 110 + rand() * (WORLD_H - 220);
    let clear = true;
    for (let i = 0; i < SAMPLES; i += 6) {
      const dx = centre[i].x - x, dy = centre[i].y - y;
      if (dx * dx + dy * dy < 210 * 210) { clear = false; break; }
    }
    if (!clear || cutDist(x, y) < 120) continue;
    const r = rand();
    items.push({ x, y, kind: r < 0.52 ? 'palm' : r < 0.68 ? 'rock' : r < 0.86 ? 'flower' : 'umbrella',
      s: 0.75 + rand() * 0.7, hue: rand(), lean: (rand() - 0.5) * 0.5 });
  }
  return items;
})();
export const VOLCANO = { x: 1500, y: 1010 };
export const LIGHTHOUSE = { x: 2780, y: 300 };
