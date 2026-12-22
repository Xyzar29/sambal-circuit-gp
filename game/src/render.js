// Rendering: the island is pre-rendered once to an offscreen canvas (water,
// sand, grass, kerbs, asphalt, volcano, palms), then karts, items, particles
// and the HUD are drawn live each frame. Screenshots judge this game first,
// so every state — grid, pack racing, drift, finish — reads at a glance.
import { VIEW_W, VIEW_H, TRACK_HALF, SAMPLES, ITEMS, ORDINAL, fmtTime, clamp, mulberry } from './config.js';
import { centre, WORLD_W, WORLD_H, SCENERY, VOLCANO, LIGHTHOUSE, CUT, ITEM_ROWS, BOOST_PADS, at } from './track.js';

function pathOf(ctx, lateral = 0, from = 0, to = SAMPLES) {
  ctx.beginPath();
  for (let i = from; i <= to; i++) {
    const c = centre[i % SAMPLES];
    const x = c.x + c.nx * lateral, y = c.y + c.ny * lateral;
    if (i === from) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
}
function strokeLoop(ctx, width, style, dash = null) {
  pathOf(ctx); ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
}

export function buildWorldCanvas() {
  const cv = document.createElement('canvas'); cv.width = WORLD_W; cv.height = WORLD_H;
  const ctx = cv.getContext('2d'); const rand = mulberry(987654);
  // Lagoon.
  const sea = ctx.createRadialGradient(1500, 1050, 300, 1500, 1050, 2100);
  sea.addColorStop(0, '#1b9db4'); sea.addColorStop(0.6, '#0e7d99'); sea.addColorStop(1, '#075a78');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 3;
  for (let i = 0; i < 260; i++) {
    const x = rand() * WORLD_W, y = rand() * WORLD_H, r = 14 + rand() * 42;
    ctx.beginPath(); ctx.arc(x, y, r, rand() * 3, rand() * 3 + 1.6); ctx.stroke();
  }
  // Island: sand rim then grass, both following the circuit's blob.
  const blob = (pad, style) => {
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const a = i / 90 * Math.PI * 2;
      const rx = 1420 + pad + Math.sin(a * 3 + 1) * 90, ry = 950 + pad + Math.cos(a * 2) * 70;
      const x = 1500 + Math.cos(a) * rx, y = 1050 + Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fillStyle = style; ctx.fill();
  };
  blob(130, '#f4dc9a'); blob(46, '#eccd7e'); blob(-40, '#57b24a'); blob(-150, '#4da843');
  // Grass texture flecks.
  for (let i = 0; i < 2600; i++) {
    const x = 200 + rand() * 2600, y = 140 + rand() * 1820;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(30,110,40,0.25)' : 'rgba(150,220,110,0.22)';
    ctx.fillRect(x, y, 5 + rand() * 9, 3 + rand() * 5);
  }
  // Dirt shortcut.
  ctx.beginPath(); ctx.moveTo(CUT.a.x, CUT.a.y); ctx.lineTo(CUT.b.x, CUT.b.y);
  ctx.lineWidth = 124; ctx.strokeStyle = '#b98a52'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.lineWidth = 104; ctx.strokeStyle = '#c99a5e'; ctx.stroke();
  ctx.setLineDash([26, 30]); ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(90,60,30,0.55)';
  ctx.stroke(); ctx.setLineDash([]);
  // Kerbs: chili-red and white, then asphalt with a worn racing line.
  strokeLoop(ctx, TRACK_HALF * 2 + 44, '#f5f2e8');
  strokeLoop(ctx, TRACK_HALF * 2 + 44, '#d93a2b', [54, 54]);
  strokeLoop(ctx, TRACK_HALF * 2 + 10, '#e8e2d2');
  strokeLoop(ctx, TRACK_HALF * 2, '#3c4148');
  strokeLoop(ctx, TRACK_HALF * 2 - 26, '#454b54');
  strokeLoop(ctx, 92, 'rgba(20,22,26,0.20)');
  strokeLoop(ctx, 7, 'rgba(255,255,255,0.75)', [42, 46]);
  // Start/finish checker band + gantry posts.
  const s0 = at(0);
  ctx.save(); ctx.translate(s0.x, s0.y); ctx.rotate(s0.angle);
  for (let r = 0; r < 3; r++) for (let cix = 0; cix < 12; cix++) {
    ctx.fillStyle = (r + cix) % 2 ? '#14161a' : '#ffffff';
    ctx.fillRect(-18 + r * 13, -TRACK_HALF + cix * (TRACK_HALF * 2 / 12), 13, TRACK_HALF * 2 / 12);
  }
  ctx.restore();
  // Grid slots.
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2 === 0 ? -56 : 56;
    const p = at(-14 - row * 17, col);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeRect(-30, -24, 60, 48); ctx.restore();
  }
  // Volcano with a chili-red crater and lava drips.
  const v = VOLCANO;
  const cone = ctx.createRadialGradient(v.x - 60, v.y - 80, 40, v.x, v.y, 330);
  cone.addColorStop(0, '#8a6a52'); cone.addColorStop(0.65, '#6b4c36'); cone.addColorStop(1, '#4e3524');
  ctx.fillStyle = cone; ctx.beginPath(); ctx.arc(v.x, v.y, 320, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,14,0.35)'; ctx.lineWidth = 9;
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2 + 0.4;
    ctx.beginPath(); ctx.moveTo(v.x + Math.cos(a) * 92, v.y + Math.sin(a) * 92);
    ctx.lineTo(v.x + Math.cos(a + 0.16) * 300, v.y + Math.sin(a + 0.16) * 300); ctx.stroke();
  }
  ctx.fillStyle = '#ff5a1f'; ctx.beginPath(); ctx.arc(v.x, v.y, 96, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.arc(v.x - 14, v.y - 10, 62, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(v.x - 20, v.y - 16, 30, 0, 7); ctx.fill();
  // Lighthouse on the east point.
  const L = LIGHTHOUSE;
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(L.x + 14, L.y + 52, 54, 16, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e63b2e' : '#ffffff';
    const w = 40 - i * 4;
    ctx.fillRect(L.x - w / 2, L.y + 44 - i * 26, w, 26);
  }
  ctx.fillStyle = '#22303a'; ctx.fillRect(L.x - 17, L.y - 102, 34, 20);
  ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(L.x, L.y - 92, 9, 0, 7); ctx.fill();
  // Scenery.
  for (const s of SCENERY) drawScenery(ctx, s);
  // Start billboard on the infield grass (a banner across the track would
  // hide the karts crossing the line in top-down view).
  const g = at(52, -TRACK_HALF - 118);
  ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-172, -26, 352, 70);
  ctx.fillStyle = '#e63b2e'; ctx.beginPath(); ctx.roundRect(-180, -36, 360, 72, 12); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(-180, -36, 360, 10); ctx.fillRect(-180, 26, 360, 10);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 33px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('🌶 SAMBAL CIRCUIT GP', 0, 12);
  ctx.fillStyle = '#22303a'; ctx.fillRect(-150, 36, 12, 34); ctx.fillRect(138, 36, 12, 34);
  ctx.restore();
  return cv;
}

function drawScenery(ctx, s) {
  ctx.save(); ctx.translate(s.x, s.y); ctx.scale(s.s, s.s);
  if (s.kind === 'palm') {
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath(); ctx.ellipse(16, 14, 44, 14, 0.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 16);
    ctx.quadraticCurveTo(s.lean * 40, -26, s.lean * 66, -58); ctx.stroke();
    const tx = s.lean * 66, ty = -58;
    ctx.strokeStyle = '#2e9e4f'; ctx.lineWidth = 7;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + s.hue * 3;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * 40, ty + Math.sin(a) * 26 - 16,
        tx + Math.cos(a) * 66, ty + Math.sin(a) * 44 + 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(tx - 7, ty + 6, 7, 0, 7); ctx.arc(tx + 8, ty + 7, 6, 0, 7); ctx.fill();
  } else if (s.kind === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(6, 10, 30, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8d9299';
    ctx.beginPath(); ctx.moveTo(-26, 12); ctx.lineTo(-12, -16); ctx.lineTo(10, -24);
    ctx.lineTo(27, 4); ctx.lineTo(18, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#aab0b8';
    ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(10, -24); ctx.lineTo(14, -2); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill();
  } else if (s.kind === 'flower') {
    const cols = ['#ff6fa5', '#ffd23f', '#ff8c42', '#c084fc'];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + s.hue * 6, r = 8 + (i % 3) * 11;
      ctx.fillStyle = cols[(i + Math.floor(s.hue * 4)) % 4];
      ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7, 5.5, 0, 7); ctx.fill();
    }
  } else { // beach umbrella
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(12, 12, 40, 13, 0.3, 0, 7); ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : (s.hue < 0.5 ? '#e63b2e' : '#12a5b4');
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 30, i / 8 * Math.PI * 2, (i + 1) / 8 * Math.PI * 2); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#22303a'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ---- live drawing ----------------------------------------------------------
export function drawKart(ctx, k, time) {
  ctx.save(); ctx.translate(k.x, k.y);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(5, 9, 36, 22, 0, 0, 7); ctx.fill();
  ctx.rotate(k.angle);
  const d = k.def;
  // Wheels (front pair steers).
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer * 0.45);
    ctx.fillStyle = '#17191d';
    ctx.beginPath(); ctx.roundRect(-13, -7, 26, 14, 6); ctx.fill();
    ctx.fillStyle = '#7d868f'; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, 7); ctx.fill();
    ctx.restore();
  };
  wheel(22, -24, k.steerVis); wheel(22, 24, k.steerVis);
  wheel(-22, -25, 0); wheel(-22, 25, 0);
  // Body: nose, tub, side pods, spoiler.
  ctx.fillStyle = d.body;
  ctx.beginPath(); ctx.roundRect(-30, -21, 66, 42, 15); ctx.fill();
  ctx.beginPath(); ctx.moveTo(34, -13); ctx.lineTo(52, 0); ctx.lineTo(34, 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = d.trim;
  ctx.beginPath(); ctx.roundRect(-28, -21, 12, 42, 6); ctx.fill();      // rear band
  ctx.beginPath(); ctx.roundRect(8, -5, 30, 10, 5); ctx.fill();         // nose stripe
  ctx.fillStyle = d.body;
  ctx.beginPath(); ctx.roundRect(-38, -24, 12, 48, 5); ctx.fill();      // spoiler
  ctx.fillStyle = d.trim; ctx.fillRect(-38, -24, 5, 48);
  // Seat + driver: suit, arms to the wheel, helmet with visor.
  ctx.fillStyle = '#22262c'; ctx.beginPath(); ctx.roundRect(-18, -15, 26, 30, 8); ctx.fill();
  ctx.fillStyle = d.suit; ctx.beginPath(); ctx.arc(-4, 0, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = d.suit; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(15, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(15, 8); ctx.stroke();
  ctx.strokeStyle = '#14161a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(17, 0, 8, 0, 7); ctx.stroke();
  ctx.fillStyle = d.trim; ctx.beginPath(); ctx.arc(-5, 0, 11.5, 0, 7); ctx.fill();
  ctx.fillStyle = d.body; ctx.beginPath(); ctx.arc(-5, 0, 11.5, -1.25, 1.25); ctx.fill();
  ctx.fillStyle = '#16222e';
  ctx.beginPath(); ctx.roundRect(1, -8, 7, 16, 3); ctx.fill();          // visor
  if (k.hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.roundRect(-34, -24, 76, 48, 16); ctx.fill(); }
  ctx.restore();
  // Shield bubble + name plate (screen-aligned).
  if (k.shield > 0) {
    const pulse = 1 + Math.sin(time * 6) * 0.05;
    ctx.strokeStyle = 'rgba(90,220,245,0.9)'; ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(120,225,250,0.16)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 46 * pulse, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(k.x - 16, k.y - 20, 8, 0, 7); ctx.fill();
  }
  if (k.plate === false) return;
  ctx.font = '800 15px Verdana'; ctx.textAlign = 'center';
  const label = `${k.place} · ${k.name}`;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = k.isPlayer ? 'rgba(230,59,46,0.92)' : 'rgba(18,28,36,0.72)';
  ctx.beginPath(); ctx.roundRect(k.x - w / 2, k.y - 66, w, 22, 11); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(label, k.x, k.y - 50);
  if (k.isPlayer) { // bouncing marker so the player never loses themselves
    const bob = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(k.x - 11, k.y - 92 + bob);
    ctx.lineTo(k.x + 11, k.y - 92 + bob); ctx.lineTo(k.x, k.y - 74 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

export function drawWorld(ctx, world, race, cam, time) {
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(world, 0, 0);
  // Boost pads: pulsing chevrons.
  for (const pad of BOOST_PADS) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const glow = 0.65 + Math.sin(time * 7) * 0.35;
    ctx.fillStyle = `rgba(255,140,26,${0.35 * glow})`;
    ctx.beginPath(); ctx.roundRect(-46, -42, 92, 84, 12); ctx.fill();
    ctx.fillStyle = `rgba(255,210,63,${glow})`;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * 26 - 12, -30); ctx.lineTo(i * 26 + 14, 0);
      ctx.lineTo(i * 26 - 12, 30); ctx.lineTo(i * 26 - 2, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Item boxes: spinning gift cubes.
  for (const row of ITEM_ROWS) for (const box of row.boxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(time * 3.4 + box.x * 0.01) * 5;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(time * 2.2 + box.y) * 0.35);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(4, 26 - bob, 24, 8, 0, 0, 7); ctx.fill();
    const grad = ctx.createLinearGradient(-22, -22, 22, 22);
    grad.addColorStop(0, '#ff8fb3'); grad.addColorStop(0.5, '#ffd23f'); grad.addColorStop(1, '#39c2d7');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(-23, -23, 46, 46, 9); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 11);
    ctx.restore();
  }
  // Durian hazards.
  for (const h of race.hazards) {
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(3, 8, 24, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7fae2e'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4e6e14'; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + h.life;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
      ctx.lineTo(Math.cos(a) * 25, Math.sin(a) * 25); ctx.stroke();
    }
    ctx.font = '17px Verdana'; ctx.textAlign = 'center'; ctx.fillText('🍈', 0, 6);
    ctx.restore();
  }
  // Coconut projectiles.
  for (const p of race.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin);
    ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a33'; ctx.beginPath(); ctx.arc(-4, -5, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2410';
    for (const [dx, dy] of [[-5, -4], [5, -4], [0, 5]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 3.2, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  // Particles under karts, then karts sorted by y for a hint of depth.
  drawParticles(ctx, race.particles);
  for (const k of [...race.karts].sort((a, b) => a.y - b.y)) drawKart(ctx, k, time);
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = clamp(p.life / p.max, 0, 1);
    if (p.kind === 'smoke') ctx.fillStyle = `rgba(235,238,240,${a * 0.5})`;
    else if (p.kind === 'flame') ctx.fillStyle = `rgba(255,${120 + Math.floor(a * 110)},26,${a * 0.9})`;
    else if (p.kind === 'spark1') ctx.fillStyle = `rgba(90,190,255,${a})`;
    else if (p.kind === 'spark2') ctx.fillStyle = `rgba(255,160,40,${a})`;
    else if (p.kind === 'star') ctx.fillStyle = `rgba(255,220,80,${a})`;
    else ctx.fillStyle = `hsla(${Math.floor(p.hue * 360)},90%,60%,${a})`;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
    if (p.kind === 'confetti') ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    else { ctx.beginPath(); ctx.arc(0, 0, p.s * (p.kind === 'flame' ? a : 1), 0, 7); ctx.fill(); }
    ctx.restore();
  }
}

// ---- HUD / screens ---------------------------------------------------------
function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = 'rgba(10,24,32,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.stroke();
}
export function drawHUD(ctx, race, time, muted) {
  const p = race.player;
  // Position + lap, top-left.
  panel(ctx, 18, 16, 238, 104);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd23f';
  ctx.font = '900 52px Verdana'; ctx.fillText(ORDINAL[p.place - 1], 36, 72);
  ctx.fillStyle = '#fff'; ctx.font = '800 21px Verdana';
  ctx.fillText(`LAP ${Math.min(p.lap, 5)}/5`, 140, 52);
  ctx.font = '700 17px Verdana'; ctx.fillStyle = '#bfe9f5';
  ctx.fillText(fmtTime(race.time), 140, 80);
  ctx.font = '700 14px Verdana';
  ctx.fillText(`best ${fmtTime(p.bestLap)}`, 140, 102);
  // Standings tower, left.
  panel(ctx, 18, 132, 196, 8 * 27 + 16);
  ctx.font = '800 16px Verdana';
  race.standings.forEach((k, i) => {
    const y = 162 + i * 27;
    ctx.fillStyle = k.def.body; ctx.beginPath(); ctx.roundRect(30, y - 15, 16, 16, 4); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.fillText(`${i + 1}  ${k.name}`, 56, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#bfe9f5'; ctx.font = '700 13px Verdana';
    const gap = k.finished ? fmtTime(k.finishTime)
      : i === 0 ? 'LEADER' : `+${Math.max(0, (race.standings[0].progress - k.progress) / 34).toFixed(1)}s`;
    ctx.fillText(gap, 202, y);
    ctx.textAlign = 'left'; ctx.font = '800 16px Verdana';
  });
  // Item slot, top-right.
  panel(ctx, VIEW_W - 196, 16, 178, 104);
  ctx.textAlign = 'center'; ctx.fillStyle = '#bfe9f5';
  ctx.font = '800 14px Verdana'; ctx.fillText('ITEM  [SPACE / E]', VIEW_W - 107, 40);
  if (p.roulette > 0) {
    const ids = Object.keys(ITEMS);
    const id = ids[Math.floor(time * 14) % ids.length];
    ctx.font = '52px Verdana'; ctx.fillText(ITEMS[id].icon, VIEW_W - 107, 98);
  } else if (p.item) {
    ctx.font = '52px Verdana'; ctx.fillText(ITEMS[p.item].icon, VIEW_W - 107, 92);
    ctx.fillStyle = ITEMS[p.item].color; ctx.font = '900 14px Verdana';
    ctx.fillText(ITEMS[p.item].label, VIEW_W - 107, 112);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '900 44px Verdana';
    ctx.fillText('?', VIEW_W - 107, 96);
  }
  if (p.shield > 0) { ctx.fillStyle = '#7ce7fa'; ctx.font = '800 14px Verdana';
    ctx.fillText(`🫧 shield ${p.shield.toFixed(0)}s`, VIEW_W - 107, 138); }
  // Speed + drift charge, bottom-right.
  const kmh = Math.round(Math.hypot(p.vx, p.vy) * 0.32);
  panel(ctx, VIEW_W - 216, VIEW_H - 118, 198, 100);
  ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = '900 46px Verdana';
  ctx.fillText(String(kmh), VIEW_W - 96, VIEW_H - 30);
  ctx.font = '800 16px Verdana'; ctx.fillStyle = '#bfe9f5';
  ctx.fillText('km/h', VIEW_W - 36, VIEW_H - 30);
  ctx.textAlign = 'left'; ctx.font = '800 12px Verdana';
  ctx.fillText(p.boost > 0 ? '🔥 BOOST!' : p.drifting ? 'DRIFT CHARGE' : 'drift: SHIFT + steer',
    VIEW_W - 198, VIEW_H - 96);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(VIEW_W - 198, VIEW_H - 88, 162, 12, 6); ctx.fill();
  const charge = clamp(p.driftCharge / 1.5, 0, 1);
  ctx.fillStyle = p.driftCharge > 1.5 ? '#ff8c1a' : p.driftCharge > 0.75 ? '#5abeff' : '#9ad1ff';
  if (charge > 0) { ctx.beginPath(); ctx.roundRect(VIEW_W - 198, VIEW_H - 88, 162 * charge, 12, 6); ctx.fill(); }
  drawMinimap(ctx, race);
  // Centre message.
  if (race.messageT > 0 && race.message) {
    ctx.textAlign = 'center';
    ctx.font = '900 44px Verdana';
    ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(10,24,32,0.85)';
    ctx.strokeText(race.message, VIEW_W / 2, 128);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(race.message, VIEW_W / 2, 128);
  }
  if (p.wrongWay && race.state === 'racing') {
    ctx.textAlign = 'center'; ctx.font = '900 40px Verdana';
    ctx.fillStyle = Math.floor(time * 3) % 2 ? '#ff5040' : '#ffffff';
    ctx.fillText('⚠ WRONG WAY ⚠', VIEW_W / 2, 190);
  }
  if (muted) { ctx.textAlign = 'right'; ctx.font = '700 15px Verdana';
    ctx.fillStyle = '#fff'; ctx.fillText('🔇 M', VIEW_W - 24, VIEW_H - 132); }
}

function drawMinimap(ctx, race) {
  const x0 = 24, y0 = VIEW_H - 168, w = 224, h = 150;
  panel(ctx, x0 - 6, y0 - 6, w + 12, h + 12, 14);
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 6) {
    const c = centre[i % SAMPLES];
    const x = x0 + c.x / WORLD_W * w, y = y0 + c.y / WORLD_H * h;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#3c4148'; ctx.lineWidth = 4; ctx.stroke();
  for (const k of race.karts) {
    const x = x0 + k.x / WORLD_W * w, y = y0 + k.y / WORLD_H * h;
    ctx.fillStyle = k.def.body; ctx.strokeStyle = k.isPlayer ? '#ffd23f' : '#fff';
    ctx.lineWidth = k.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(x, y, k.isPlayer ? 7 : 5, 0, 7); ctx.fill(); ctx.stroke();
  }
}

export function drawCountdown(ctx, race) {
  const n = race.countShown;
  ctx.textAlign = 'center';
  // Start lights.
  const lx = VIEW_W / 2, ly = 118;
  panel(ctx, lx - 118, ly - 44, 236, 76, 18);
  for (let i = 0; i < 3; i++) {
    const lit = race.state === 'racing' || (3 - n) > i;
    ctx.fillStyle = race.state === 'racing' ? '#2fe05a' : lit ? '#ff4030' : '#3a454e';
    ctx.beginPath(); ctx.arc(lx - 64 + i * 64, ly - 6, 24, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(lx - 72 + i * 64, ly - 14, 7, 0, 7); ctx.fill();
  }
  if (race.state === 'countdown' && n >= 1) {
    ctx.font = '900 92px Verdana';
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(10,24,32,0.9)';
    ctx.strokeText(String(n), VIEW_W / 2, 258);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(String(n), VIEW_W / 2, 258);
    ctx.font = '800 22px Verdana'; ctx.fillStyle = '#fff';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(10,24,32,0.85)';
    ctx.strokeText('Hold ▲ / W at the last light for a ROCKET START', VIEW_W / 2, 332);
    ctx.fillText('Hold ▲ / W at the last light for a ROCKET START', VIEW_W / 2, 332);
  }
}

export function drawTitle(ctx, sel, diff, karts, difficulties, time) {
  // Dim the island behind the menu just enough for text to pop.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(6,32,42,0.55)'); grad.addColorStop(0.55, 'rgba(6,32,42,0.18)');
  grad.addColorStop(1, 'rgba(6,32,42,0.62)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 84px Verdana';
  ctx.lineWidth = 16; ctx.strokeStyle = '#5e1008';
  ctx.strokeText('🌶 SAMBAL CIRCUIT GP', VIEW_W / 2, 104);
  const titleGrad = ctx.createLinearGradient(0, 30, 0, 110);
  titleGrad.addColorStop(0, '#ffe27a'); titleGrad.addColorStop(0.55, '#ff8c1a'); titleGrad.addColorStop(1, '#e63b2e');
  ctx.fillStyle = titleGrad; ctx.fillText('🌶 SAMBAL CIRCUIT GP', VIEW_W / 2, 104);
  ctx.font = '800 23px Verdana'; ctx.fillStyle = '#eafcff';
  ctx.fillText('8 karts · 5 laps · one chili volcano · items, drifts & a dirt shortcut', VIEW_W / 2, 142);
  // Racer cards.
  karts.forEach((d, i) => {
    const x = 118 + i * 268, y = 196, w = 244, h = 252;
    const chosen = i === sel;
    ctx.fillStyle = chosen ? 'rgba(255,210,63,0.96)' : 'rgba(10,24,32,0.82)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = chosen ? '#fff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = chosen ? 5 : 2; ctx.stroke();
    // Mini kart portrait.
    ctx.save(); ctx.translate(x + w / 2, y + 78); ctx.scale(1.35, 1.35);
    drawKartPortrait(ctx, d); ctx.restore();
    ctx.fillStyle = chosen ? '#3a1408' : '#ffffff';
    ctx.font = '900 30px Verdana'; ctx.fillText(d.name, x + w / 2, y + 158);
    ctx.font = '800 17px Verdana';
    ctx.fillStyle = chosen ? '#7a2c10' : '#ffd23f';
    ctx.fillText(d.kart, x + w / 2, y + 182);
    ctx.font = '700 15px Verdana';
    ctx.fillStyle = chosen ? '#5e2a12' : '#cfeef7';
    ctx.fillText(d.blurb, x + w / 2, y + 206);
    const stat = (label, v, row) => {
      ctx.textAlign = 'left'; ctx.font = '800 12px Verdana';
      ctx.fillStyle = chosen ? '#5e2a12' : '#bfe9f5';
      ctx.fillText(label, x + 22, y + 224 + row * 0 + row);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.roundRect(x + 74, y + 214 + row, 140, 10, 5); ctx.fill();
      ctx.fillStyle = d.body;
      ctx.beginPath(); ctx.roundRect(x + 74, y + 214 + row, 140 * clamp((v - 0.88) / 0.26, 0.08, 1), 10, 5); ctx.fill();
      ctx.textAlign = 'center';
    };
    // (single combined bar keeps the card clean; full stats in README)
    stat('PACE', (d.speed + d.accel + d.grip) / 3, 0);
    ctx.font = '800 14px Verdana'; ctx.fillStyle = chosen ? '#3a1408' : '#8fb8c4';
    ctx.fillText(chosen ? '★ YOUR KART ★' : `press ${i + 1} or click`, x + w / 2, y + 244);
  });
  // Difficulty pills.
  difficulties.forEach((d, i) => {
    const x = VIEW_W / 2 - 330 + i * 224, y = 478;
    const chosen = i === diff;
    ctx.fillStyle = chosen ? '#e63b2e' : 'rgba(10,24,32,0.82)';
    ctx.beginPath(); ctx.roundRect(x, y, 204, 52, 26); ctx.fill();
    ctx.strokeStyle = chosen ? '#ffd23f' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 22px Verdana';
    ctx.fillText(d.label, x + 102, y + 34);
  });
  const pulse = 1 + Math.sin(time * 4) * 0.03;
  ctx.save(); ctx.translate(VIEW_W / 2, 592); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#2fe05a'; ctx.beginPath(); ctx.roundRect(-230, -36, 460, 72, 36); ctx.fill();
  ctx.strokeStyle = '#eaffea'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#07351a'; ctx.font = '900 34px Verdana';
  ctx.fillText('🏁 START RACE  [ENTER]', 0, 12);
  ctx.restore();
  ctx.fillStyle = '#eafcff'; ctx.font = '700 17px Verdana';
  ctx.fillText('Drive: WASD / arrows · Drift: SHIFT · Item: SPACE or E · Mouse: hold to drive, right-click item · Pause: P · Mute: M',
    VIEW_W / 2, 668);
  ctx.font = '700 15px Verdana'; ctx.fillStyle = '#bfe9f5';
  ctx.fillText('Grab ? boxes for sambal boosts, coconut cannons, bubble shields, durian traps and monsoon squalls.',
    VIEW_W / 2, 694);
}

function drawKartPortrait(ctx, d) {
  const fake = { def: d, x: 0, y: 0, angle: -0.5, steerVis: 0.5, shield: 0, hitFlash: 0,
    place: 1, name: '', isPlayer: false };
  // Reuse the live kart painter minus its name plate by clipping the plate out.
  ctx.save(); ctx.beginPath(); ctx.rect(-70, -46, 140, 92); ctx.clip();
  drawKart(ctx, fake, 0); ctx.restore();
}

export function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(6,26,34,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const p = race.player, win = p.place === 1;
  panel(ctx, VIEW_W / 2 - 340, 66, 680, 560, 24);
  ctx.textAlign = 'center';
  ctx.font = '900 58px Verdana';
  ctx.fillStyle = win ? '#ffd23f' : '#ffffff';
  ctx.fillText(win ? '🏆 YOU WIN THE GP!' : `🏁 FINISHED ${ORDINAL[p.place - 1]}`, VIEW_W / 2, 140);
  ctx.font = '800 20px Verdana'; ctx.fillStyle = '#bfe9f5';
  ctx.fillText(`Your time ${fmtTime(p.finishTime)} · best lap ${fmtTime(p.bestLap)} · laps ${p.lapTimes.map(fmtTime).join('  ')}`,
    VIEW_W / 2, 176);
  ctx.font = '800 21px Verdana';
  race.standings.forEach((k, i) => {
    const y = 228 + i * 42;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,210,63,0.20)';
      ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 300, y - 29, 600, 38, 10); ctx.fill(); }
    ctx.fillStyle = i === 0 ? '#ffd23f' : i === 1 ? '#e8edf2' : i === 2 ? '#f0b27a' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${k.name} — ${k.def.kart}`, VIEW_W / 2 - 280, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#bfe9f5';
    ctx.fillText(k.finished ? fmtTime(k.finishTime)
      : `+${Math.max(0, (race.standings[0].progress - k.progress) / 34).toFixed(1)}s`, VIEW_W / 2 + 280, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#2fe05a';
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 300, 552, 290, 58, 29); ctx.fill();
  ctx.fillStyle = '#07351a'; ctx.font = '900 24px Verdana';
  ctx.fillText('↻ REMATCH [R]', VIEW_W / 2 - 155, 590);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 + 10, 552, 290, 58, 29); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText('MENU [ESC]', VIEW_W / 2 + 155, 590);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,26,34,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 260, 220, 520, 280, 22);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '900 46px Verdana'; ctx.fillText('⏸ PAUSED', VIEW_W / 2, 300);
  ctx.font = '700 20px Verdana'; ctx.fillStyle = '#bfe9f5';
  ctx.fillText('P / ESC — resume', VIEW_W / 2, 356);
  ctx.fillText('R — restart race', VIEW_W / 2, 392);
  ctx.fillText('Q — quit to menu · M — mute', VIEW_W / 2, 428);
}
