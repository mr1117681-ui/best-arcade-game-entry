// Entities: the salvage drone, spiralling debris, scrap pickups, bolts and
// solar flares. One clear job: create them and step their motion each frame.

import { WORLD } from './state.js';

export function makeDrone() {
  return {
    x: WORLD.starX,
    y: WORLD.starY - 200,
    vx: 0,
    vy: 0,
    radius: 13,
    angle: -Math.PI / 2,
    invulnerable: 0,
    fireCooldown: 0,
    thrust: 0,
  };
}

// Debris spawns at the rim and spirals into the star. Shooting it pays
// little; the scrap it drops is where the money is.
export function spawnDebris(wave, rng) {
  const angle = rng() * Math.PI * 2;
  const dist = 430 + rng() * 60;
  const kinds = ['rock', 'rock', 'panel', 'tank'];
  const kind = kinds[Math.floor(rng() * kinds.length)];
  const speed = 26 + wave * 3.5 + rng() * 22;
  return {
    kind,
    x: WORLD.starX + Math.cos(angle) * dist,
    y: WORLD.starY + Math.sin(angle) * dist,
    angle,
    dist,
    spin: (rng() - 0.5) * 3,
    rot: rng() * Math.PI * 2,
    // Tangential drift makes the spiral curve instead of a straight dive.
    swirl: 0.55 + rng() * 0.35,
    speed,
    radius: kind === 'tank' ? 20 : kind === 'panel' ? 16 : 12 + rng() * 8,
    hp: kind === 'tank' ? 3 : 1,
    maxHp: kind === 'tank' ? 3 : 1,
  };
}

export function stepDebris(d, dt) {
  d.dist -= d.speed * dt;
  d.angle += d.swirl * dt * (d.speed / 60);
  d.rot += d.spin * dt;
  d.x = WORLD.starX + Math.cos(d.angle) * d.dist;
  d.y = WORLD.starY + Math.sin(d.angle) * d.dist;
}

// Scrap drifts toward the star, briskly, so it reaches the pay rings while
// the player can still reach it. Touch it to bank it; if it reaches the
// star it burns and is gone. Closer to the star = bigger multiplier.
export function spawnScrap(x, y, rng) {
  const a = Math.atan2(WORLD.starY - y, WORLD.starX - x) + (rng() - 0.5) * 0.9;
  const speed = 40 + rng() * 30;
  return {
    x,
    y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    radius: 8,
    value: 25,
    life: 9,
    bob: rng() * Math.PI * 2,
  };
}

export function stepScrap(s, dt) {
  const dx = WORLD.starX - s.x;
  const dy = WORLD.starY - s.y;
  const d = Math.hypot(dx, dy) || 1;
  // Steady pull toward the star, plus its own drift.
  s.vx += (dx / d) * 60 * dt;
  s.vy += (dy / d) * 60 * dt;
  s.vx *= (1 - 0.25 * dt);
  s.vy *= (1 - 0.25 * dt);
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.life -= dt;
  s.bob += dt * 5;
}

// Pay zone of a point: 3x inside the danger ring, 2x in the mid ring, 1x out.
export function payZone(x, y) {
  const d = Math.hypot(x - WORLD.starX, y - WORLD.starY);
  if (d <= WORLD.dangerRadius) return { mult: 3, name: 'EMBER ZONE x3' };
  if (d <= WORLD.midRadius) return { mult: 2, name: 'HOT RING x2' };
  return { mult: 1, name: '' };
}

export function makeBolt(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x, y,
    vx: (dx / len) * 620,
    vy: (dy / len) * 620,
    radius: 4,
    life: 0.9,
  };
}

export function stepBolt(b, dt) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.life -= dt;
}

// A solar flare: telegraphed, then a shockwave ring sweeps outward from the
// star. Caught inside the ring band when it passes = one lost life.
export function makeFlare() {
  return {
    phase: 'warn', // warn -> sweep -> done
    timer: 1.6,
    radius: WORLD.starRadius + 8,
    speed: 340,
    band: 26,
  };
}

export function stepFlare(f, dt) {
  if (f.phase === 'warn') {
    f.timer -= dt;
    if (f.timer <= 0) f.phase = 'sweep';
  } else if (f.phase === 'sweep') {
    f.radius += f.speed * dt;
    if (f.radius > 560) f.phase = 'done';
  }
}

export function makeParticle(x, y, color, count, speed) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    parts.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.4 + Math.random() * 0.5,
      maxLife: 0.9,
      size: 2 + Math.random() * 3,
      color,
    });
  }
  return parts;
}

export function stepParticles(parts, dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) parts.splice(i, 1);
  }
}
