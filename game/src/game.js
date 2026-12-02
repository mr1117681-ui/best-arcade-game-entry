// Game logic: spawning, collisions, scoring, waves, flares, lives.
// One clear job: step the world one frame and decide what happens.

import { WORLD, PHASE } from './state.js';
import {
  makeDrone, spawnDebris, stepDebris, spawnScrap, stepScrap, payZone,
  makeBolt, stepBolt, makeFlare, stepFlare, makeParticle, stepParticles,
} from './entities.js';

export function createGame() {
  return {
    state: null, // set by reset()
    drone: makeDrone(),
    debris: [],
    scraps: [],
    bolts: [],
    flares: [],
    particles: [],
    floaters: [],
  };
}

export function resetGame(game, state) {
  game.state = state;
  game.drone = makeDrone();
  game.debris = [];
  game.scraps = [];
  game.bolts = [];
  game.flares = [];
  game.particles = [];
  game.floaters = [];
  state.flareTimer = 16;
  state.spawnTimer = 0;
  state.waveTime = 0;
}

function addFloater(game, x, y, text, color, size) {
  game.floaters.push({ x, y, text, color: color || '#ffe98a', size: size || 18, life: 1.1, maxLife: 1.1 });
}

function burst(game, x, y, color, count, speed) {
  game.particles.push(...makeParticle(x, y, color, count, speed));
}

function spawnWaveDebris(game) {
  const state = game.state;
  const count = 2 + Math.min(3, Math.floor(state.wave / 2));
  for (let i = 0; i < count; i++) {
    game.debris.push(spawnDebris(state.wave, Math.random));
  }
}

function hurtDrone(game, reason) {
  const state = game.state;
  if (game.drone.invulnerable > 0 || state.phase !== PHASE.PLAYING) return;
  state.lives -= 1;
  state.combo = 0;
  state.flash = 1;
  state.shake = 14;
  game.drone.invulnerable = 2.2;
  burst(game, game.drone.x, game.drone.y, '#ff5d73', 26, 260);
  game.audio.hurt();
  if (state.lives <= 0) {
    state.phase = PHASE.OVER;
    state.overReason = reason;
    burst(game, game.drone.x, game.drone.y, '#ffb347', 60, 380);
    game.audio.gameOver();
  }
}

function collectScrap(game, s) {
  const state = game.state;
  const zone = payZone(s.x, s.y);
  state.combo += 1;
  state.comboTimer = 2.0;
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
  const comboMult = 1 + Math.min(state.combo - 1, 8) * 0.25;
  const gained = Math.round(s.value * zone.mult * comboMult);
  state.score += gained;
  state.scrapCollected += 1;
  addFloater(game, s.x, s.y - 14, `+${gained}`, zone.mult === 3 ? '#ff8a7a' : zone.mult === 2 ? '#ffb347' : '#ffe98a', zone.mult === 3 ? 22 : 18);
  if (zone.mult === 3) addFloater(game, s.x, s.y - 36, 'EMBER x3!', '#ff6b5e', 14);
  burst(game, s.x, s.y, '#ffe98a', 10, 140);
  game.audio.pickup(state.combo);
}

function fireBolt(game, tx, ty) {
  const drone = game.drone;
  if (drone.fireCooldown > 0) return;
  drone.fireCooldown = 0.22;
  game.bolts.push(makeBolt(drone.x, drone.y, tx, ty));
  drone.angle = Math.atan2(ty - drone.y, tx - drone.x);
  game.audio.shoot();
}

function aimTarget(game, input) {
  // Aim assist: snap to the debris nearest the aim point, so shots feel
  // generous; without a nearby target, aim exactly where pointed.
  let aim = { x: input.mouseX, y: input.mouseY };
  if (!input.usingMouse) {
    let best = null;
    let bestD = Infinity;
    for (const d of game.debris) {
      const dist = Math.hypot(d.x - game.drone.x, d.y - game.drone.y);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    if (best) aim = { x: best.x, y: best.y };
    else return { x: game.drone.x, y: game.drone.y - 100 };
  }
  let snap = null;
  let snapD = 280;
  for (const d of game.debris) {
    const dist = Math.hypot(d.x - aim.x, d.y - aim.y);
    if (dist < snapD) { snapD = dist; snap = d; }
  }
  return snap ? { x: snap.x, y: snap.y } : aim;
}

export function update(game, input, dt) {
  const state = game.state;
  const drone = game.drone;
  dt = Math.min(dt, 0.05);
  state.time += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);

  // Floating score popups always animate.
  for (let i = game.floaters.length - 1; i >= 0; i--) {
    const f = game.floaters[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) game.floaters.splice(i, 1);
  }
  stepParticles(game.particles, dt);

  if (state.phase === PHASE.TITLE) {
    // Idle drift behind the title so the first screenshot is alive.
    if (game.debris.length < 6 && Math.random() < dt * 2) {
      game.debris.push(spawnDebris(1, Math.random));
    }
    for (const d of game.debris) stepDebris(d, dt * 0.6);
    game.debris = game.debris.filter((d) => d.dist > WORLD.starRadius + 20);
    return;
  }
  if (state.phase !== PHASE.PLAYING) return;

  // --- combo decay ---
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  // --- drone movement: mouse glides, keys push ---
  const mv = input.moveVector();
  if (input.hasMoveKeys()) {
    drone.vx = mv.x * 340;
    drone.vy = mv.y * 340;
    drone.thrust = Math.hypot(mv.x, mv.y);
    input.usingMouse = false;
  } else if (input.usingMouse) {
    const dx = input.mouseX - drone.x;
    const dy = input.mouseY - drone.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.min(520, dist * 7);
    drone.vx = dist > 2 ? (dx / dist) * speed : 0;
    drone.vy = dist > 2 ? (dy / dist) * speed : 0;
    drone.thrust = Math.min(1, dist / 60);
  } else {
    drone.vx *= (1 - 6 * dt);
    drone.vy *= (1 - 6 * dt);
    drone.thrust = 0;
  }
  drone.x = Math.max(16, Math.min(WORLD.width - 16, drone.x + drone.vx * dt));
  drone.y = Math.max(16, Math.min(WORLD.height - 16, drone.y + drone.vy * dt));
  if (Math.hypot(drone.vx, drone.vy) > 20) {
    drone.angle = Math.atan2(drone.vy, drone.vx);
  }
  if (drone.invulnerable > 0) drone.invulnerable -= dt;
  if (drone.fireCooldown > 0) drone.fireCooldown -= dt;

  // --- firing: hold mouse or Space for steady fire ---
  if (input.firePressed || input.mouseDown || input.keys.has(' ')) {
    const t = aimTarget(game, input);
    fireBolt(game, t.x, t.y);
  }

  // --- waves: a new wave every 22 seconds, faster spawns as waves rise ---
  state.waveTime += dt;
  if (state.waveTime >= 22) {
    state.waveTime = 0;
    state.wave += 1;
    addFloater(game, WORLD.width / 2, 130, `WAVE ${state.wave}`, '#c9a7ff', 30);
    game.audio.waveUp();
  }
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnWaveDebris(game);
    state.spawnTimer = Math.max(0.55, 1.7 - state.wave * 0.09);
  }

  // --- solar flares: telegraphed, then a ring sweeps outward ---
  state.flareTimer -= dt;
  if (state.flareTimer <= 0) {
    game.flares.push(makeFlare());
    state.flareTimer = 15 + Math.random() * 8;
    game.audio.flareWarn();
  }
  for (let i = game.flares.length - 1; i >= 0; i--) {
    const f = game.flares[i];
    stepFlare(f, dt);
    if (f.phase === 'sweep') {
      const dd = Math.hypot(drone.x - WORLD.starX, drone.y - WORLD.starY);
      if (Math.abs(dd - f.radius) < f.band / 2 + drone.radius) {
        hurtDrone(game, 'Caught in a solar flare.');
        game.flares.splice(i, 1);
        continue;
      }
    }
    if (f.phase === 'done') game.flares.splice(i, 1);
  }

  // --- debris: spiral in, burn at the star, kill on contact ---
  for (let i = game.debris.length - 1; i >= 0; i--) {
    const d = game.debris[i];
    stepDebris(d, dt);
    if (d.dist <= WORLD.starRadius + 6) {
      burst(game, d.x, d.y, '#ff7a1a', 8, 120);
      game.debris.splice(i, 1);
      continue;
    }
    if (Math.hypot(d.x - drone.x, d.y - drone.y) < d.radius + drone.radius - 2) {
      burst(game, d.x, d.y, '#8d7d8a', 18, 220);
      game.debris.splice(i, 1);
      hurtDrone(game, 'Smashed by spiralling debris.');
      if (state.phase !== PHASE.PLAYING) return;
    }
  }

  // --- the star itself burns ---
  const starDist = Math.hypot(drone.x - WORLD.starX, drone.y - WORLD.starY);
  if (starDist < WORLD.starRadius + drone.radius - 2) {
    hurtDrone(game, 'Flew into the dying star.');
    if (state.phase !== PHASE.PLAYING) return;
    // Shove the drone back out so one touch is one life, not a chain.
    const a = Math.atan2(drone.y - WORLD.starY, drone.x - WORLD.starX);
    drone.x = WORLD.starX + Math.cos(a) * (WORLD.starRadius + 60);
    drone.y = WORLD.starY + Math.sin(a) * (WORLD.starRadius + 60);
  }

  // --- bolts: fly, hit debris, drop scrap ---
  for (let i = game.bolts.length - 1; i >= 0; i--) {
    const b = game.bolts[i];
    stepBolt(b, dt);
    let dead = b.life <= 0 || b.x < 0 || b.x > WORLD.width || b.y < 0 || b.y > WORLD.height;
    if (!dead) {
      for (let j = game.debris.length - 1; j >= 0; j--) {
        const d = game.debris[j];
        if (Math.hypot(b.x - d.x, b.y - d.y) < d.radius + b.radius) {
          dead = true;
          d.hp -= 1;
          if (d.hp <= 0) {
            state.debrisShot += 1;
            state.score += 10;
            burst(game, d.x, d.y, '#9fc4ff', 16, 200);
            const drops = d.kind === 'tank' ? 3 : 2;
            for (let k = 0; k < drops; k++) game.scraps.push(spawnScrap(d.x, d.y, Math.random));
            addFloater(game, d.x, d.y - 16, '+10', '#9fc4ff', 15);
            game.audio.shatter();
            game.debris.splice(j, 1);
          }
          break;
        }
      }
    }
    if (dead) game.bolts.splice(i, 1);
  }

  // --- scrap: collect it, or watch it burn ---
  for (let i = game.scraps.length - 1; i >= 0; i--) {
    const s = game.scraps[i];
    stepScrap(s, dt);
    const sd = Math.hypot(s.x - WORLD.starX, s.y - WORLD.starY);
    if (sd <= WORLD.starRadius + 4 || s.life <= 0) {
      if (sd <= WORLD.starRadius + 4) burst(game, s.x, s.y, '#ff7a1a', 6, 90);
      game.scraps.splice(i, 1);
      continue;
    }
    if (Math.hypot(s.x - drone.x, s.y - drone.y) < s.radius + drone.radius + 4) {
      collectScrap(game, s);
      game.scraps.splice(i, 1);
    }
  }
}

// HUD text the DOM reads each frame.
export function hudText(state) {
  return {
    score: String(state.score),
    wave: String(state.wave),
    lives: '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, 3 - state.lives)),
    combo: state.combo >= 2 ? `COMBO x${state.combo}` : '',
  };
}
