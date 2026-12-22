// Race simulation: kart physics (velocity-vector model with drift), rival AI
// on a racing line with rubber-banding, items, projectiles and standings.
import { SAMPLES, LAPS, rollItem, clamp, angleWrap, mulberry } from './config.js';
import { centre, at, nearest, surfaceAt, ITEM_ROWS, BOOST_PADS } from './track.js';

let nextId = 1;
export function makeKart(def, isPlayer, gridSlot) {
  // Grid: two columns behind the start line, player starts sixth of eight.
  const row = Math.floor(gridSlot / 2), col = gridSlot % 2 === 0 ? -56 : 56;
  const spot = at(-14 - row * 17, col);
  return {
    id: nextId++, def, isPlayer, name: def.name,
    x: spot.x, y: spot.y, angle: spot.angle, vx: 0, vy: 0,
    index: ((SAMPLES - 14 - row * 17) % SAMPLES + SAMPLES) % SAMPLES,
    progress: -14 - row * 17, lateral: col, place: gridSlot + 1,
    lap: 1, lapStart: 0, lapTimes: [], bestLap: Infinity,
    item: null, roulette: 0, shield: 0, boost: 0, spin: 0, slow: 0,
    drifting: false, driftCharge: 0, driftDir: 0, offroad: false, wrongWay: false,
    finished: false, finishTime: null, wheelSpin: 0, steerVis: 0,
    aiOffset: (mulberry(gridSlot * 77 + 5)() - 0.5) * 90,
    aiThink: 0, itemDelay: 0, skill: def.skill ?? 1, nerve: def.nerve ?? 0.6,
    stats: { speed: def.speed ?? 1, accel: def.accel ?? 1, grip: def.grip ?? 1 },
    hitFlash: 0, padCooldown: 0,
  };
}

export class Race {
  constructor(playerDef, rivals, difficulty, seed = 1) {
    this.rand = mulberry(seed * 1000003 + 17);
    this.difficulty = difficulty;
    this.time = 0; this.state = 'countdown'; this.countdown = 3.6; this.countShown = 4;
    this.message = ''; this.messageT = 0;
    this.projectiles = []; this.hazards = []; this.particles = [];
    this.events = []; // {type, kart, ...} drained by main for sound/messages
    for (const row of ITEM_ROWS) for (const b of row.boxes) b.taken = 0;
    // Grid order: rivals shuffled by seed, player sixth.
    const order = [...rivals].sort(() => this.rand() - 0.5);
    this.karts = [];
    let ri = 0;
    for (let slot = 0; slot < 8; slot++) {
      if (slot === 5) this.karts.push(makeKart(playerDef, true, slot));
      else this.karts.push(makeKart(order[ri++], false, slot));
    }
    this.player = this.karts.find(k => k.isPlayer);
    this.updatePlaces();
  }
  emit(type, kart, extra = {}) { this.events.push({ type, kart, ...extra }); }
  say(text, secs = 2.2) { this.message = text; this.messageT = secs; }

  updatePlaces() {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1; if (b.finished) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach((k, i) => k.place = i + 1);
    this.standings = sorted;
  }

  // Input shape: {throttle:-1..1, steer:-1..1, drift:bool, useItem:bool}
  step(dt, playerInput, autopilot = false) {
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const shown = Math.ceil(this.countdown - 0.6);
      if (shown !== this.countShown && shown >= 0 && shown <= 3) {
        this.countShown = shown; this.emit('count', null, { final: shown === 0 });
      }
      if (this.countdown <= 0.6) {
        this.state = 'racing'; this.time = 0;
        for (const k of this.karts) k.lapStart = 0;
        // Rocket start: holding throttle in the final beat earns a boost.
        if (playerInput.throttle > 0 && this.countdown > 0.15) {
          this.player.boost = Math.max(this.player.boost, 0.9);
          this.say('ROCKET START! 🚀', 1.6); this.emit('boost', this.player);
        } else this.say('GO! GO! GO!', 1.4);
      }
      this.updateParticles(dt);
      return;
    }
    if (this.state === 'finished') { this.updateParticles(dt); return; }
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;

    for (const k of this.karts) {
      const input = k.isPlayer && !autopilot ? playerInput : this.aiInput(k, dt);
      if (k.finished) { input.throttle = 0.35; input.drift = false; }
      this.drive(k, input, dt);
      if (input.useItem) this.useItem(k);
    }
    this.collideKarts();
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updatePlaces();
  }

  drive(k, input, dt) {
    const near = nearest(k.x, k.y, k.index);
    // Unwrap progress across the start line.
    let delta = near.index - k.index;
    if (delta > SAMPLES / 2) delta -= SAMPLES;
    if (delta < -SAMPLES / 2) delta += SAMPLES;
    const prevProgress = k.progress;
    k.progress += delta; k.index = near.index; k.lateral = near.lateral;
    const surf = surfaceAt(k.x, k.y, near);
    k.offroad = surf.kind === 'grass';
    k.wrongWay = delta < -0.02 && Math.hypot(k.vx, k.vy) > 120 && !k.finished;

    // Lap crossing (progress counts samples from the start line).
    const lapNow = Math.floor(k.progress / SAMPLES) + 1;
    if (lapNow > k.lap && prevProgress < (k.lap) * SAMPLES) {
      const lapTime = this.time - k.lapStart;
      if (k.lap >= 1 && lapTime > 5) {
        k.lapTimes.push(lapTime); k.bestLap = Math.min(k.bestLap, lapTime);
      }
      k.lapStart = this.time; k.lap = lapNow;
      if (lapNow > LAPS && !k.finished) {
        k.finished = true; k.finishTime = this.time;
        this.emit('finish', k);
        if (k.isPlayer) { this.state = 'finished'; }
        else if (!this.player.finished) this.say(`${k.name} finished — race for your place!`, 2.6);
      } else if (k.isPlayer) {
        this.emit('lap', k, { lap: lapNow });
        this.say(lapNow === LAPS ? 'FINAL LAP! 🏁' : `LAP ${lapNow} / ${LAPS}`, 2);
      }
    }

    const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
    let fSpeed = k.vx * fx + k.vy * fy;
    let lSpeed = -k.vx * fy + k.vy * fx;
    const speed = Math.hypot(k.vx, k.vy);

    if (k.spin > 0) {
      k.spin -= dt; k.angle += dt * 11 * (k.spinDir || 1);
      k.vx *= Math.exp(-2.4 * dt); k.vy *= Math.exp(-2.4 * dt);
      k.drifting = false; k.driftCharge = 0;
    } else {
      // Steering bites harder at speed; drifting turns sharper still.
      const steerAuthority = clamp(Math.abs(fSpeed) / 240, 0, 1) * Math.sign(fSpeed || 1);
      const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fSpeed > 218;
      if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(input.steer); k.driftCharge = 0; }
      if (k.drifting) {
        if (!input.drift || fSpeed < 170) {
          // Release: charge tiers pay out as boost.
          if (k.driftCharge > 1.5) { k.boost = Math.max(k.boost, 1.15); this.emit('driftBoost', k, { tier: 2 }); }
          else if (k.driftCharge > 0.75) { k.boost = Math.max(k.boost, 0.7); this.emit('driftBoost', k, { tier: 1 }); }
          k.drifting = false; k.driftCharge = 0;
        } else {
          k.driftCharge += dt;
          k.angle += k.driftDir * 2.55 * dt * clamp(fSpeed / 420, 0.55, 1.15);
          if (this.rand() < 0.75) this.spawnParticle(k, 'smoke');
          if (k.driftCharge > 0.75 && this.rand() < 0.6)
            this.spawnParticle(k, k.driftCharge > 1.5 ? 'spark2' : 'spark1');
        }
      } else {
        k.angle += input.steer * 2.35 * steerAuthority * dt;
      }
      k.steerVis = input.steer;

      // Engine, boost, squall-slow and surface drag set the speed ceiling.
      let top = 468 * k.stats.speed;
      if (!k.isPlayer) top *= k.skill * this.difficulty.aiPace * this.rubberBand(k);
      if (k.boost > 0) { k.boost -= dt; top = 668; if (this.rand() < 0.9) this.spawnParticle(k, 'flame'); }
      if (k.slow > 0) { k.slow -= dt; top *= 0.52; }
      if (surf.kind === 'grass') top *= 0.46;
      if (surf.kind === 'dirt') top *= 0.88;
      const accel = 438 * k.stats.accel * (k.boost > 0 ? 1.5 : 1);
      if (input.throttle > 0) fSpeed += accel * input.throttle * dt * clamp(1 - fSpeed / (top * 1.12), 0.12, 1);
      else if (input.throttle < 0) fSpeed += (fSpeed > 30 ? -620 : -300) * dt;
      fSpeed -= fSpeed * (0.32 + surf.drag * 0.55) * dt;         // rolling drag
      if (fSpeed > top) fSpeed = Math.max(top, fSpeed - 900 * dt);
      fSpeed = clamp(fSpeed, -190, 820);
      // Lateral grip: the heart of the drift feel.
      const grip = (k.drifting ? 2.1 : 9.5) * k.stats.grip * surf.grip;
      lSpeed *= Math.exp(-grip * dt);
      const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
      k.vx = nfx * fSpeed - nfy * lSpeed;
      k.vy = nfy * fSpeed + nfx * lSpeed;
    }
    k.x += k.vx * dt; k.y += k.vy * dt;
    k.wheelSpin += fSpeed * dt * 0.06;
    if (k.shield > 0) k.shield -= dt;
    if (k.hitFlash > 0) k.hitFlash -= dt;
    if (k.padCooldown > 0) k.padCooldown -= dt;
    if (k.roulette > 0) {
      k.roulette -= dt;
      if (k.roulette <= 0) { k.item = rollItem(k.place, this.karts.length, this.rand); this.emit('itemReady', k); }
    }
    // Boost pads.
    if (k.padCooldown <= 0) for (const pad of BOOST_PADS) {
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 58) {
        k.boost = Math.max(k.boost, 0.95); k.padCooldown = 1.2;
        this.emit('pad', k); break;
      }
    }
    void speed;
  }

  rubberBand(k) {
    const gap = (this.player.progress - k.progress) / SAMPLES; // laps behind player
    return clamp(1 + gap * 0.10, 0.94, 1.07);
  }

  aiInput(k, dt) {
    const speed = Math.hypot(k.vx, k.vy);
    const look = 26 + speed * 0.085;
    // Racing line: swing wide before corners, clip the apex inside them.
    const aheadCurve = centre[(k.index + 55) % SAMPLES].curve;
    const apex = clamp((centre[(k.index + 30) % SAMPLES].curve - 0.25) * 130, 0, 62);
    const wobble = Math.sin(this.time * 0.35 + k.id * 1.7) * 16;
    const targetLat = clamp(k.aiOffset * (1 - apex / 90) + wobble, -78, 78);
    const target = at(k.index + look, targetLat);
    // Dodge hazards and slower karts just ahead.
    let tx = target.x, ty = target.y;
    for (const h of this.hazards) {
      const d = Math.hypot(h.x - k.x, h.y - k.y);
      if (d < 150) { tx += (k.x - h.x) / (d + 1) * 90; ty += (k.y - h.y) / (d + 1) * 90; }
    }
    const want = Math.atan2(ty - k.y, tx - k.x);
    const diff = angleWrap(want - k.angle);
    const steer = clamp(diff * 2.1, -1, 1);
    // Brake for what the road does next, not what it does now.
    const brake = aheadCurve > 0.85 && speed > 372 ? -0.7
      : aheadCurve > 0.55 && speed > 432 ? 0.15 : 1;
    const drift = Math.abs(diff) > 0.42 && speed > 288 && aheadCurve > 0.4;
    // Item use: hold shields, fire when someone is in range, boost on straights.
    let useItem = false;
    if (k.item && !k.finished) {
      k.itemDelay -= dt;
      if (k.itemDelay <= 0) {
        if (k.item === 'bubble' && k.shield <= 0) useItem = true;
        else if (k.item === 'sambal' && aheadCurve < 0.35) useItem = true;
        else if (k.item === 'squall' && k.place > 3) useItem = true;
        else if (k.item === 'durian' && this.karts.some(o => o !== k && k.progress - o.progress > 4 && k.progress - o.progress < 60)) useItem = true;
        else if (k.item === 'coconut' && this.karts.some(o => o !== k && o.progress - k.progress > 4 && o.progress - k.progress < 85)) useItem = true;
        if (useItem) k.itemDelay = 1.5 + this.rand() * 3 / k.nerve;
      }
    }
    return { throttle: brake, steer, drift, useItem };
  }

  useItem(k) {
    if (!k.item || k.roulette > 0 || k.spin > 0 || k.finished) return;
    const item = k.item; k.item = null;
    this.emit('useItem', k, { item });
    if (item === 'sambal') { k.boost = Math.max(k.boost, 1.7); this.emit('boost', k); }
    else if (item === 'bubble') { k.shield = 9; }
    else if (item === 'coconut') {
      this.projectiles.push({
        x: k.x + Math.cos(k.angle) * 34, y: k.y + Math.sin(k.angle) * 34,
        vx: Math.cos(k.angle) * 880 + k.vx * 0.35, vy: Math.sin(k.angle) * 880 + k.vy * 0.35,
        owner: k, life: 2.6, spin: 0,
      });
    } else if (item === 'durian') {
      this.hazards.push({
        x: k.x - Math.cos(k.angle) * 44, y: k.y - Math.sin(k.angle) * 44,
        owner: k, life: 26, arm: 0.8,
      });
    } else if (item === 'squall') {
      for (const o of this.karts) if (o !== k && o.progress > k.progress && !o.finished) {
        if (o.shield > 0) { o.shield = 0; this.emit('shieldPop', o); }
        else { o.slow = Math.max(o.slow, 2.6); this.emit('squallHit', o); }
      }
      this.emit('squall', k);
      if (!k.isPlayer && this.player.progress > k.progress) this.say('🌧 MONSOON SQUALL!', 1.8);
    }
  }

  hitKart(k, source) {
    if (k.finished || k.spin > 0) return;
    if (k.shield > 0) { k.shield = 0; this.emit('shieldPop', k); return; }
    k.spin = k.def.name === 'GEDE' ? 0.85 : 1.25;
    k.spinDir = this.rand() < 0.5 ? -1 : 1;
    k.hitFlash = 0.35; k.boost = 0;
    this.emit('hit', k, { source });
    for (let i = 0; i < 14; i++) this.spawnParticle(k, 'star');
    if (k.isPlayer) this.say('SPUN OUT! 💫', 1.6);
  }

  collideKarts() {
    for (let i = 0; i < this.karts.length; i++) for (let j = i + 1; j < this.karts.length; j++) {
      const a = this.karts[i], b = this.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
          b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
          if (rel < -160) this.emit('bump', a.isPlayer ? a : b);
        }
      }
    }
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      p.life -= dt; p.spin += dt * 14;
      // Gentle homing toward the nearest kart ahead of the owner.
      let best = null, bestD = 460;
      for (const k of this.karts) {
        if (k === p.owner || k.finished) continue;
        const d = Math.hypot(k.x - p.x, k.y - p.y);
        if (d < bestD) { bestD = d; best = k; }
      }
      if (best) {
        const want = Math.atan2(best.y - p.y, best.x - p.x);
        const cur = Math.atan2(p.vy, p.vx);
        const turn = clamp(angleWrap(want - cur), -2.4 * dt, 2.4 * dt);
        const sp = Math.hypot(p.vx, p.vy), na = cur + turn;
        p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (this.rand() < 0.5) this.particles.push({
        x: p.x, y: p.y, vx: 0, vy: -14, life: 0.35, max: 0.35, kind: 'smoke', s: 5,
      });
      for (const k of this.karts) {
        if (k === p.owner || k.finished) continue;
        if (Math.hypot(k.x - p.x, k.y - p.y) < 34) { this.hitKart(k, 'coconut'); p.life = 0; break; }
      }
    }
    this.projectiles = this.projectiles.filter(p => p.life > 0);
  }

  updateHazards(dt) {
    for (const h of this.hazards) {
      h.life -= dt; if (h.arm > 0) h.arm -= dt;
      for (const k of this.karts) {
        if (k.finished || (k === h.owner && h.arm > 0)) continue;
        if (Math.hypot(k.x - h.x, k.y - h.y) < 36) { this.hitKart(k, 'durian'); h.life = 0; break; }
      }
    }
    this.hazards = this.hazards.filter(h => h.life > 0);
  }

  updatePickups(dt) {
    for (const row of ITEM_ROWS) for (const box of row.boxes) {
      if (box.taken > 0) { box.taken -= dt; continue; }
      for (const k of this.karts) {
        if (k.item || k.roulette > 0 || k.finished) continue;
        if (Math.hypot(k.x - box.x, k.y - box.y) < 46) {
          box.taken = 6; k.roulette = 0.9;
          this.emit('pickup', k);
          for (let i = 0; i < 10; i++) this.spawnParticle(k, 'spark1');
          break;
        }
      }
    }
  }

  spawnParticle(k, kind) {
    const back = k.angle + Math.PI + (this.rand() - 0.5) * 0.7;
    const conf = {
      smoke:  { s: 9 + this.rand() * 10, life: 0.7, sp: 40 },
      flame:  { s: 12 + this.rand() * 10, life: 0.28, sp: 190 },
      spark1: { s: 4, life: 0.4, sp: 130 },
      spark2: { s: 5, life: 0.5, sp: 160 },
      star:   { s: 6, life: 0.8, sp: 150 },
      confetti:{ s: 7, life: 1.8, sp: 230 },
    }[kind];
    this.particles.push({
      x: k.x + Math.cos(back) * 24, y: k.y + Math.sin(back) * 24,
      vx: Math.cos(back) * conf.sp + k.vx * 0.25,
      vy: Math.sin(back) * conf.sp + k.vy * 0.25 - (kind === 'confetti' ? 160 : 0),
      life: conf.life, max: conf.life, kind, s: conf.s,
      hue: this.rand(), rot: this.rand() * 6.28,
    });
    if (this.particles.length > 700) this.particles.splice(0, this.particles.length - 700);
  }
  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'confetti') { p.vy += 260 * dt; p.rot += dt * 7; }
      if (p.kind === 'smoke') { p.s += 26 * dt; p.vy -= 22 * dt; }
    }
    this.particles = this.particles.filter(p => p.life > 0);
  }
  celebrate(k) { for (let i = 0; i < 90; i++) this.spawnParticle(k, 'confetti'); }
}
